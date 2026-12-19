const { execFileSync } = require('node:child_process')
const { mkdirSync, writeFileSync } = require('node:fs')
const path = require('node:path')
const symbol = require('../plugins/symbol')
const { letters, colors } = require('../plugins/lettering')
const root = path.join(
  path.dirname(require.resolve('../app.json')),
  'assets/branding',
)
mkdirSync(root, { recursive: true })
function render(name, w, h, view, body, label) {
  const content = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}" role="img" aria-label="${label}">
${body}
</svg>
`
  writeFileSync(path.join(root, name + '.svg'), content)
  execFileSync(
    'rsvg-convert',
    ['-o', path.join(root, name + '.png'), path.join(root, name + '.svg')],
    { stdio: 'inherit' },
  )
}
for (const [mode, [bg, first, last]] of Object.entries(colors)) {
  const paths = letters
    .map(
      ([x, d], i) =>
        `  <path fill="${i < 4 ? first : last}" fill-rule="evenodd" transform="translate(${x} 0)" d="${d}"/>`,
    )
    .join('\n')
  render(
    'wordmark-' + mode,
    1440,
    288,
    '-12 -14 720 144',
    `  <rect x="-12" y="-14" width="720" height="144" fill="${bg}"/>\n` + paths,
    'BrowShelf',
  )
  render('inline-' + mode, 720, 144, '-12 -14 720 144', paths, 'BrowShelf')
}
const rect = '<rect width="1024" height="1024" fill="#FFFFFF"/>'
function logo(scale, tint) {
  return symbol
    .map(
      ([d, fill]) =>
        `  <path fill="${tint ?? fill}" fill-rule="evenodd" transform="translate(512 512) scale(${scale}) translate(-248.5 -250.5)" d="${d}"/>`,
    )
    .join('\n')
}
render('icon', 1024, 1024, '0 0 1024 1024', rect + logo(3), 'BrowShelf')
render(
  'adaptive-foreground',
  1024,
  1024,
  '0 0 1024 1024',
  logo(2.2),
  'BrowShelf',
)
render(
  'adaptive-background',
  1024,
  1024,
  '0 0 1024 1024',
  rect,
  'White background',
)
render(
  'monochrome',
  1024,
  1024,
  '0 0 1024 1024',
  logo(2.2, '#000000'),
  'BrowShelf',
)
