// External intents cannot supply a game URL or an invented player title.
// Internal Router navigation and validated reminder responses use router.push.
export function redirectSystemPath({
  path,
}: {
  path: string
  initial: boolean
}) {
  return __DEV__ ? path : '/'
}
