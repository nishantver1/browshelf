// One UTF-8 document for Android's private assets and the release companion.
const { readFileSync } = require('node:fs')
const path = require('node:path')
const files = [
  ['BrowShelf and third-party credits', 'THIRD_PARTY_NOTICES.md'],
  ['BrowShelf • MIT', 'LICENSE'],
  ['Community catalog • MIT', 'docs/licenses/catalog-MIT.txt'],
  [
    'Apache License 2.0 • Material Icons and dependencies',
    'docs/licenses/Apache-2.0.txt',
  ],
  ['Native library attribution', 'docs/licenses/native.txt'],
  ['Direct npm dependencies', 'docs/licenses/npm-direct.txt'],
  [
    'Transitive dependencies and upstream notices',
    'docs/licenses/release-notices.txt',
  ],
]
function notices() {
  const inventory = readFileSync(
    require.resolve('../docs/licenses/release-inventory.md'),
    'utf8',
  )
  const groups = new Map()
  for (const [, name, license] of inventory.matchAll(
    /^\| `([^`]+)` \| ([^|]+) \| [^|]+ \|$/gm,
  )) {
    if (!groups.has(license)) groups.set(license, [])
    groups.get(license).push(name)
  }
  if (!groups.has('Apache-2.0') || !groups.has('MIT'))
    throw Error('Missing dependency inventory')
  const index = Array.from(
    groups,
    ([license, names]) => license + '\n' + names.join('\n'),
  ).join('\n\n')
  return (
    files
      .map(
        ([heading, file]) =>
          '===== ' +
          heading +
          ' =====\n\n' +
          readFileSync(
            path.join(path.dirname(require.resolve('../app.json')), file),
            'utf8',
          ).trimEnd() +
          '\n',
      )
      .join('\n') +
    '\n===== Dependency index by license =====\n\n' +
    index +
    '\n'
  )
}
module.exports = notices
if (require.main === module) process.stdout.write(notices())
