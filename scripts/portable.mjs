// Build a self-contained review copy that does not need the development server.
import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
const result = await build({
  build: {
    write: false,
    assetsInlineLimit: 500000,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const output = result.output
const js = output.find((x) => x.type === 'chunk' && x.isEntry)
if (output.filter((x) => x.type === 'chunk').length !== 1) throw Error('Unexpected extra chunks')
const css = output.find((x) => x.fileName.endsWith('css')).source
const doc = await readFile('index.html', 'utf8')
await mkdir('review', { recursive: true })
await writeFile(
  'review/Form.html',
  doc
    .replace(/<link[^>]*>/g, '')
    .replace('</head>', () => '<style>' + css + '</style></head>')
    .replace(
      /<script[^>]*><\/script>/,
      () => '<script type="module">' + js.code.replaceAll('</script', '<\\/script') + '</script>',
    ),
)
