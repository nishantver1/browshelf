import { officialUrl, officialId } from './official'
import { NativeModules } from 'react-native'
import type { catalogRepository } from './repository'
import type { Source, Validators } from './types'
import { parseCatalog, sourceUrl } from './validation'

type Response = Partial<Validators> & { status: number; body?: string }
export type Download = (
  url: string,
  headers: Validators,
  signal: AbortSignal,
) => Promise<Response>
type Bridge = {
  download(
    id: string,
    url: string,
    etag: string | null,
    modified: string | null,
  ): Promise<Response>
  cancel(id: string): void
}
let sequence = 0
export function downloadsAvailable() {
  const bridge: Bridge | undefined = NativeModules.BrowShelfCatalog
  return (
    typeof bridge?.download === 'function' &&
    typeof bridge.cancel === 'function'
  )
}
const android: Download = async (url, headers, signal) => {
  const bridge: Bridge | undefined = NativeModules.BrowShelfCatalog
  if (!bridge)
    throw new Error('Catalog downloads require a rebuilt Android client.')
  const id = String(++sequence)
  const cancel = () => bridge.cancel(id)
  signal.addEventListener('abort', cancel)
  try {
    return await bridge.download(id, url, headers.etag, headers.modified)
  } finally {
    signal.removeEventListener('abort', cancel)
  }
}
function header(value?: string | null) {
  return value && value.length <= 512 && /^[ -~]+$/.test(value) ? value : null
}
async function request(
  download: Download,
  url: string,
  headers: Validators,
  controller: AbortController,
) {
  const { signal } = controller
  let message = 'Catalog request cancelled.'
  const timeout = setTimeout(() => {
    message = 'Catalog request timed out.'
    controller.abort()
  }, 15000)
  try {
    if (signal.aborted) throw new Error(message)
    const stopped = new Promise<never>((_, reject) =>
      signal.addEventListener('abort', () => reject(new Error(message)), {
        once: true,
      }),
    )
    return await Promise.race([stopped, download(url, headers, signal)])
  } finally {
    clearTimeout(timeout)
  }
}
type Result =
  | { source: Source; status: 'updated' | 'unchanged' }
  | { source: Source; status: 'cached'; error: string }
type Pending = {
  controller: AbortController
  result: Promise<Result>
  users: number
}
export function catalogService(
  repo: ReturnType<typeof catalogRepository>,
  download: Download = android,
) {
  const active = new Map<string, Pending>()
  async function load(
    url: string,
    controller: AbortController,
  ): Promise<Result> {
    const old = await repo.get(url)
    if (old && !old.enabled) throw new Error('Catalog disabled.')
    const headers = { etag: header(old?.etag), modified: header(old?.modified) }
    try {
      const response = await request(download, url, headers, controller)
      if (controller.signal.aborted)
        throw new Error('Catalog request cancelled.')
      const unchanged = response.status === 304
      if (unchanged && (!old || !(headers.etag || headers.modified)))
        throw new Error('Unexpected HTTP 304.')
      if (!unchanged && response.status !== 200)
        throw new Error('Catalog HTTP ' + response.status + '.')
      const catalog =
        unchanged && old ? old.catalog : parseCatalog(response.body ?? '')
      const validators = {
        etag: header(response.etag) ?? (unchanged ? headers.etag : null),
        modified:
          header(response.modified) ?? (unchanged ? headers.modified : null),
      }
      return {
        source: await repo.store(url, catalog, validators, old ?? undefined),
        status: unchanged ? 'unchanged' : 'updated',
      }
    } catch (error) {
      if (!old?.refreshedAt || active.get(url)?.controller !== controller)
        throw error
      const current = await repo.get(url)
      if (!current?.enabled || current.revision !== old.revision) throw error
      return {
        source: current,
        status: 'cached',
        error:
          typeof error === 'object' &&
          error !== null &&
          'message' in error &&
          typeof error.message === 'string'
            ? error.message
            : 'Catalog refresh failed.',
      }
    }
  }
  // Join by canonical URL. Only the final departing caller aborts the transport.
  async function refresh(input: string, signal?: AbortSignal): Promise<Result> {
    const url = sourceUrl(input)
    if (signal?.aborted) throw new Error('Catalog request cancelled.')
    let pending = active.get(url)
    if (!pending) {
      const controller = new AbortController()
      const result = load(url, controller).finally(() => {
        if (active.get(url)?.controller === controller) active.delete(url)
      })
      pending = { controller, result, users: 0 }
      active.set(url, pending)
    }
    pending.users++
    const job = pending
    return new Promise<Result>((resolve, reject) => {
      function cancel() {
        if (--job.users === 0 && active.get(url) === job) {
          active.delete(url)
          job.controller.abort()
        }
        reject(new Error('Catalog request cancelled.'))
      }
      signal?.addEventListener('abort', cancel)
      job.result
        .then(resolve, reject)
        .finally(() => signal?.removeEventListener('abort', cancel))
    })
  }
  // A preview is never registered until the caller confirms this exact response.
  async function preview(input: string, signal: AbortSignal) {
    const url = sourceUrl(input)
    await repo.checkNew(url)
    if (signal.aborted) throw new Error('Catalog request cancelled.')
    const controller = new AbortController()
    const cancel = () => controller.abort()
    signal.addEventListener('abort', cancel)
    try {
      const response = await request(
        download,
        url,
        { etag: null, modified: null },
        controller,
      )
      if (response.status !== 200)
        throw new Error('Catalog HTTP ' + response.status + '.')
      const catalog = parseCatalog(response.body ?? '')
      if (url === officialUrl && catalog.id !== officialId)
        throw new Error('Unexpected official catalog identifier.')
      await repo.checkNew(url, catalog.id)
      const validators = {
        etag: header(response.etag),
        modified: header(response.modified),
      }
      return {
        url,
        catalog,
        recommended: url === officialUrl && catalog.id === officialId,
        confirm: () => repo.store(url, catalog, validators),
      }
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  }
  return { refresh, preview }
}
