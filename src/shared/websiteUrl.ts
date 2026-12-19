import { URL } from 'react-native-url-polyfill'

export function websiteUrl(value: string): string | null {
  const input = value.trim()
  if (
    !/^https?:\/\/[^/?#@%]+(?:[/?#]|$)/i.test(input) ||
    /[\s\u0000-\u001f\u007f\\]/.test(input)
  )
    return null

  try {
    const url = new URL(input)
    if (!url.hostname || url.username || url.password) return null
    url.hostname = url.hostname.toLowerCase()
    return url.href
  } catch {
    return null
  }
}
