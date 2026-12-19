import { normalizeDomain } from './domains'
export type Override = 'global' | 'on' | 'off'
export type BlockingSettings = {
  enabled: boolean
  network: boolean
  cosmetic: boolean
  popups: boolean
  easyList: boolean
  easyPrivacy: boolean
  blocked: string[]
  domains: string[]
}
export const defaults: BlockingSettings = {
  enabled: false,
  network: false,
  cosmetic: true,
  popups: true,
  easyList: false,
  easyPrivacy: false,
  blocked: [],
  domains: [],
}
export function readSettings(raw: string | null): BlockingSettings {
  if (!raw) return defaults
  try {
    const value: unknown = JSON.parse(raw)
    if (
      !value ||
      typeof value !== 'object' ||
      !('enabled' in value) ||
      typeof value.enabled !== 'boolean' ||
      !('cosmetic' in value) ||
      typeof value.cosmetic !== 'boolean' ||
      !('popups' in value) ||
      typeof value.popups !== 'boolean' ||
      !('domains' in value) ||
      !Array.isArray(value.domains)
    )
      return defaults
    const domains = new Set<string>()
    for (const domain of value.domains) {
      const normalized = typeof domain === 'string' && normalizeDomain(domain)
      if (!normalized) return defaults
      domains.add(normalized)
    }
    const blocked = new Set<string>()
    if ('blocked' in value && Array.isArray(value.blocked)) {
      for (const input of value.blocked.slice(0, 256)) {
        const host = typeof input === 'string' && normalizeDomain(input)
        if (host) blocked.add(host)
      }
    }
    return {
      easyList: 'easyList' in value && value.easyList === true,
      easyPrivacy: 'easyPrivacy' in value && value.easyPrivacy === true,
      blocked: [...blocked],
      enabled: value.enabled,
      network: 'network' in value && value.network === true,
      cosmetic: value.cosmetic,
      popups: value.popups,
      domains: [...domains],
    }
  } catch {
    return defaults
  }
}
