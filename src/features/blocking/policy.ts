import { allowed } from './domains'
import type { BlockingSettings, Override } from './preferences'
function active(settings: BlockingSettings, override: Override) {
  return override === 'global' ? settings.enabled : override === 'on'
}

export function listMask(settings: BlockingSettings) {
  return (settings.easyList ? 1 : 0) | (settings.easyPrivacy ? 2 : 0)
}

// Fabric delivers this local identifier before loading the source. Android
// evaluates the current document itself, including redirects and history.
export function networkId(
  settings: BlockingSettings,
  override: Override,
  advanced = true,
  session?: string,
  game?: string,
) {
  if (!active(settings, override) || !settings.network) return undefined
  const id = 'browshelf-network-v1:' + settings.domains.join(',')
  if (!advanced) return id
  const mask = listMask(settings)
  if (session) {
    const saved = game && /^[a-zA-Z0-9_-]{1,100}$/.test(game) ? game : ''
    return [id, settings.blocked.join(','), mask, session, saved].join(';')
  }
  return mask || settings.blocked.length
    ? id + ';' + settings.blocked.join(',') + ';' + mask
    : id
}

export function effectivePolicy(
  settings: BlockingSettings,
  override: Override,
  hostname: string,
) {
  const enabled = active(settings, override)
  const exempt = allowed(hostname, settings.domains)
  return {
    exempt,
    network: enabled && settings.network && !exempt,
    cosmetic: enabled && settings.cosmetic && !exempt,
    popups: enabled && settings.popups,
  }
}
