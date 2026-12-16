// Films the real lesson (dist/index.html) with real pointer and wheel input, one picture per frame of the film.
//   node film/capture.mjs            all takes -> film/out/ui/<take>/00000.jpg
//   node film/capture.mjs look home 8.1 10.6 ...   single frames for a look -> shots/ui-<t>.jpg
// The page runs on our clock: animation frames, CSS transitions and Web Animations all follow tick().
import { chromium } from 'playwright-core'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const FPS = 60, VIEW = { width: 1280, height: 800 }, DPR = 2
const ease = x => x * x * x * (x * (6 * x - 15) + 10), clamp = x => Math.min(1, Math.max(0, x))
// A take: film time span, what to do before it, and the hand. Points are selectors or [x, y]; x, y in CSS pixels.
export const TAKES = {
  home: { a: 8, b: 12.2, hand: [[8, [1160, 900]], [9.1, [1160, 900]], [10.3, '#play'], [10.5, '#play', 'click'], [13, '#play']] },
  use: {
    a: 33, b: 43.1, before: async p => { await p.locator('nav button').nth(0).click(); await p.mouse.move(1290, 700) },
    hand: [[33, [1180, 860]], [33.5, [1180, 860]], [34.0, [1120, 330]], [34.02, [1120, 330], 'down'], [35.3, [640, 420]], [36.0, [700, 250], 'up'],
      [36.4, [860, 380]], [38.2, [860, 380]], [38.7, 'PIECE'], [38.75, 'PIECE', 'click'], [39.1, 'PIECE'], [39.5, [1010, 470]], [41.0, [1010, 470]], [41.35, '#view'], [41.4, '#view', 'click'], [41.9, '#view'], [42.4, [1180, 860]], [44, [1180, 860]]],
    wheel: [[36.3, 37.7, -430]],
  },
  quiz: {
    a: 43, b: 49.2, before: async p => { await p.mouse.move(1290, 700) },
    hand: [[43, [760, 860]], [43.5, 'nav button:nth-child(6)'], [43.55, 'nav button:nth-child(6)', 'click'], [43.8, 'nav button:nth-child(6)'], [44.85, '#quiz button:nth-child(3)'], [45, '#quiz button:nth-child(3)', 'click'], [45.85, '#quiz button:nth-child(3)'], [46.35, '#quiz button:nth-child(2)'], [46.5, '#quiz button:nth-child(2)', 'click'], [46.9, '#quiz button:nth-child(2)'], [47.5, [420, 900]], [50, [420, 900]]],
  },
}
export const PIECE = [1072, 385] // the piece that gets tapped; see "look"

function clock() {
  let now = 0, id = 0, seed = 11
  const calls = new Map(), seen = new WeakMap()
  Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  window.requestAnimationFrame = f => { calls.set(++id, f); return id }
  window.cancelAnimationFrame = i => calls.delete(i)
  Object.defineProperty(performance, 'now', { value: () => now })
  window.tick = ms => {
    now = ms
    const q = [...calls.values()]; calls.clear(); for (const f of q) f(now)
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { seen.set(a, now); a.pause() }
      const t = now - seen.get(a), end = a.effect.getComputedTiming().endTime
      if (t >= end) a.finish(); else a.currentTime = t
    }
  }
}

async function run(name, only) {
  const take = TAKES[name], dir = `film/out/ui/${name}`
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] })
  const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: DPR }), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(clock); await page.goto(pathToFileURL('dist/index.html').href); await page.evaluate(() => document.fonts.ready)
  const cdp = await page.context().newCDPSession(page); let ms = 0
  const tick = async () => { ms += 1000 / FPS; await page.evaluate(t => window.tick(t), ms) }
  for (let i = 0; i < 90; i++) await tick()
  if (take.before) { await take.before(page); for (let i = 0; i < 120; i++) await tick() }
  if (!only) { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }) }
  const known = {}, spot = async p => { if (p === 'PIECE') return PIECE; if (Array.isArray(p)) return p; const b = await page.locator(p).boundingBox(); if (!b) return known[p]; return known[p] = [b.x + b.width * (p === '#play' ? 0.6 : 0.68), b.y + b.height * (p === '#play' ? 0.55 : 0.74)] }
  const path = []; let from = null, k = 0, last = null, rolled = 0
  const N = Math.round((take.b - take.a) * FPS)
  for (let f = 0; f < N; f++) {
    const t = take.a + f / FPS
    while (k < take.hand.length && t >= take.hand[k][0] - 1e-6) { // reached a key
      const [time, p, act] = take.hand[k], at = last && last[0] === p ? last[1] : await spot(p); from = [time, at]; last = null
      if (act) { await page.mouse.move(...at); if (act !== 'up') await page.mouse.down(); if (act !== 'down') { await page.mouse.up() } }
      k++
    }
    let pos = from[1]
    if (k < take.hand.length) { const [t1, p] = take.hand[k]; if (!last || last[0] !== p) last = [p, await spot(p)]; const u = ease(clamp((t - from[0]) / (t1 - from[0]))); pos = [0, 1].map(i => from[1][i] + (last[1][i] - from[1][i]) * u) }
    await page.mouse.move(...pos); path.push(pos.map(v => +v.toFixed(2)))
    for (const [a, b, d] of take.wheel || []) { const want = d * ease(clamp((t - a) / (b - a))), step = Math.trunc(want - rolled); if (step && t <= b + 0.05) { await page.mouse.wheel(0, step); rolled += step } }
    await tick()
    if (only && !only.some(s => Math.abs(s - t) < 0.5 / FPS)) continue
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true })
    writeFileSync(only ? `shots/ui-${t.toFixed(2)}.jpg` : `${dir}/${String(f).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'))
    if (!only && f % 120 === 0) console.log(name, t.toFixed(1))
  }
  if (!only) writeFileSync(`film/out/ui/${name}.json`, JSON.stringify({ a: take.a, n: N, path }))
  if (errors.length) throw new Error(errors.join('\n'))
  await browser.close()
}
const [mode, name, ...ts] = process.argv.slice(2)
if (mode === 'look') await run(name, ts.map(Number)); else for (const n of mode ? [mode] : Object.keys(TAKES)) await run(n)
