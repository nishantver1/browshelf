// Plain entries are exact. A leading *. includes descendants only.
export function normalizeDomain(input: string): string | null {
  const value = input.trim().toLowerCase().replace(/\.$/, '')
  const host = value.startsWith('*.') ? value.slice(2) : value
  const labels = host.split('.')
  if (
    host.length > 253 ||
    labels.length < 2 ||
    !labels.every((label) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label),
    ) ||
    !/[a-z]/.test(labels[labels.length - 1])
  )
    return null
  return value
}

export function allowed(hostname: string, domains: readonly string[]) {
  const host = hostname.toLowerCase().replace(/\.$/, '')
  return domains.some((entry) =>
    entry.startsWith('*.') ? host.endsWith(entry.slice(1)) : host === entry,
  )
}
