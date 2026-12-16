import { build } from 'esbuild'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'

const read = path => readFile(path, 'utf8')
const packages = ['three', 'chess.js', '@fontsource/prata', '@fontsource-variable/manrope']
const licenses = await Promise.all(packages.map(async name =>
  name + '\n' + await read('node_modules/' + name + '/LICENSE')
))
const bundle = await build({
  entryPoints: ['src/style.css', 'src/app.js'], outdir: 'dist', bundle: true, minify: true,
  write: false, target: 'es2021', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }
})
const html = (await read('src/index.html'))
  .replace('/* styles */', () => bundle.outputFiles[0].text)
  .replace('/* script */', () => bundle.outputFiles[1].text.replaceAll('</script', '<\\/script'))
  .replace('<!-- licenses -->', () => '<!--\n' + licenses.join('\n') + '\n-->')
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', html)
await copyFile('src/card.jpg', 'dist/card.jpg') // the cover of the post on X

