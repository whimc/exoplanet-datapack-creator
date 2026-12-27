import { writeGuide } from './field.mjs'
import { credits } from './notices.mjs'
import { build } from 'vite'
import { writeFileSync } from 'node:fs'

const { output } = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    rollupOptions: { input: 'src/lab.jsx', output: { inlineDynamicImports: true } },
  },
})
const script = output.find((f) => f.isEntry)
const css = output.find((f) => f.fileName.endsWith('.css'))
if (!script || !css || output.length !== 2) throw Error('Check for external assets')
writeFileSync(
  'docs/index.html',
  `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Exoplanet Lab</title><style>${css.source}</style></head>
<body><div id="root"></div><script type="module">${script.code.replace(/<\/script/gi, '<\\/script')}</script>${credits}</body></html>`,
)

writeGuide()
