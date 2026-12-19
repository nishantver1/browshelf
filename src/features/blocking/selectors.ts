// Original BrowShelf rules. Only reviewed literal selectors belong here.
export const selectors = [
  'ins.adsbygoogle[data-ad-client^="ca-pub-"]',
  'iframe[src^="https://googleads.g.doubleclick.net/pagead/"]',
  'iframe[src^="https://tpc.googlesyndication.com/safeframe/"]',
  'div[data-advertisement="true"]',
  'aside[aria-label="Advertisement"]',
] as const
