// Renders the whole picture in parallel parts and joins them: node film/film.mjs <out.mp4> [samples] [parts]
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { DUR } from './plan.js'
const [out, samples = 32, parts = 7] = process.argv.slice(2), dir = 'film/out/parts', s = Date.now()
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
const cut = i => Math.round(DUR * i / parts * 2) / 2
const codes = await Promise.all(Array.from({ length: +parts }, (_, i) => new Promise(r => spawn('node', ['film/make.mjs', 'render', `${dir}/${i}.mp4`, samples, cut(i), cut(i + 1)], { stdio: ['ignore', 'ignore', 'inherit'] }).on('close', r))))
if (codes.some(Boolean)) throw new Error('a part failed: ' + codes)
writeFileSync(`${dir}/list.txt`, codes.map((_, i) => `file ${i}.mp4`).join('\n'))
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', `${dir}/list.txt`, '-c', 'copy', out], { stdio: 'inherit' })
console.log('picture done in', Math.round((Date.now() - s) / 1000) + ' s')
