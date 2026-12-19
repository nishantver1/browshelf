export type Notice = { id: number; heading: string; paragraphs: string[] }

// Group upstream notices by their package names, keeping the full text available.
export function splitNotices(text: string): Notice[] {
  const sections = text.replace(/\r\n/g, '\n').split(/^===== (.+) =====$/m)
  if (sections.length < 3) throw new Error('Invalid license document')
  const items: Notice[] = []
  for (let i = 1; i < sections.length; i += 2) {
    const [intro, ...parts] = sections[i + 1].split(/^={72}$/m)
    const append = (heading: string, body: string) =>
      items.push({
        id: items.length,
        heading,
        paragraphs: body.trim().split(/\n\s*\n/),
      })
    append(sections[i], intro)
    for (const part of parts) {
      const block = part.trim()
      if (!block) continue
      const end = block.indexOf('\n\n')
      if (end < 0) append(sections[i], block)
      else append(block.slice(0, end), block.slice(end + 2))
    }
  }
  return items
}
