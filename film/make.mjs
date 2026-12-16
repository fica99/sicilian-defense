// Makes the film.
//   node film/capture.mjs                                first: film the real lesson
//   node film/make.mjs still <dir> <samples> <t,t,...>   single frames for a look
//   node film/make.mjs render <out.mp4> [samples] [from] [to]   the picture, without sound
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), [mode, ...a] = process.argv.slice(2)
const face = (name, file) => `@font-face{font-family:${name};font-weight:100 900;font-stretch:50% 150%;src:url(data:font/woff2;base64,${readFileSync(join(root, 'node_modules/@fontsource-variable', file)).toString('base64')}) format("woff2")}`
const css = face('Anybody', 'anybody/files/anybody-latin-standard-normal.woff2') + face('Archivo', 'archivo/files/archivo-latin-standard-normal.woff2')
const js = (await build({ entryPoints: [join(root, 'film/film.js')], bundle: true, write: false, format: 'esm', target: 'es2022' })).outputFiles[0].text
let sink = null, next = 0, busy = false
const late = new Map()
async function pump() { // frames arrive in any order and leave in the right one
  if (busy) return
  busy = true
  while (late.has(next)) { const [b, r] = late.get(next); late.delete(next++); if (!sink(b)) await new Promise(sink.drain); r.end('ok') }
  busy = false
}
const server = createServer((q, r) => {
  if (q.method === 'POST') {
    const b = []
    q.on('data', d => b.push(d))
    q.on('end', () => { late.set(+q.url.slice(1), [Buffer.concat(b), r]); pump() })
    return
  }
  if (q.url === '/film.js') { r.setHeader('content-type', 'text/javascript'); return r.end(js) }
  if (q.url.startsWith('/ui/')) { const f = join(root, 'film/out', q.url); r.statusCode = existsSync(f) ? 200 : 404; return r.end(existsSync(f) ? readFileSync(f) : '') }
  r.setHeader('content-type', 'text/html')
  r.end(`<!doctype html><meta charset="utf-8"><style>${css}body{margin:0;background:#000}</style><canvas id="gl"></canvas><script type="module" src="/film.js"></script>`)
}).listen(0, '127.0.0.1')
await new Promise(r => server.on('listening', r))
const url = `http://127.0.0.1:${server.address().port}`, W = 1080, H = 1350, FPS = 60
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] })
const page = await browser.newPage({ viewport: { width: 700, height: 600 } })
page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)) })
page.on('pageerror', e => console.log('[pageerror]', e.stack.slice(0, 1500)))
await page.goto(url)
await page.waitForFunction(() => window.film?.ready, null, { timeout: 90000 })
const ff = args => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', ...args], { stdio: ['pipe', 'inherit', 'inherit'] })
  sink = b => p.stdin.write(b); sink.drain = f => p.stdin.once('drain', f)
  return () => new Promise(r => { p.on('close', r); p.stdin.end() })
}
let sent = 0
const draw = async (f0, f1, n) => { await page.evaluate(async ([a, b, n, url, i]) => { for (let f = a; f < b; f++) { await film.renderFrame(f, n); await film.send(url, i++) } await film.flush() }, [f0, f1, n, url, sent]); sent += f1 - f0 }
if (mode === 'still') {
  const [dir, n, list] = a
  mkdirSync(dir, { recursive: true })
  for (const t of list.split(',')) {
    const end = ff(['-vf', 'vflip', '-frames:v', '1', join(dir, `t${(+t).toFixed(2).padStart(5, '0')}.png`)]), s = Date.now(), f = Math.round(t * FPS)
    await draw(f, f + 1, +n); await end(); console.log(t, Date.now() - s + ' ms')
  }
} else if (mode === 'render') {
  const [out, n = 32, from = 0, to = DUR] = a, F0 = Math.round(from * FPS), F1 = Math.round(to * FPS), s = Date.now()
  const end = ff(['-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', out])
  for (let f = F0; f < F1; f += 60) {
    await draw(f, Math.min(F1, f + 60), +n)
    if ((f - F0) % 240 === 0) console.log(`${(f / FPS).toFixed(1)} s of film, ${Math.round((Date.now() - s) / 1000)} s spent`)
  }
  await end(); console.log('done', Math.round((Date.now() - s) / 1000) + ' s')
}
await browser.close(); server.close()
