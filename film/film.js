// The film: 58.5 seconds, cut to 120 beats a minute. Every frame is a function of time.
import * as T from 'three'
import { createEngine } from './engine.js'
import { createTiles, createPieces, createScreen, studio, pic, cell, at, clamp, lerp, smooth, inOut, hash } from './world.js'
import { drawInk } from './ink.js'
import { DUR, FPS, W, H, TAKES, CUTS } from './plan.js'

const canvas = document.getElementById('gl'); canvas.width = W; canvas.height = H
const renderer = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(22, W / H, 0.1, 260)
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap
await Promise.all([document.fonts.load('900 40px Anybody'), document.fonts.load('800 40px Archivo')])
const eng = createEngine({ renderer, scene, camera, W, H })
scene.environment = studio(renderer); scene.environmentIntensity = 0.62; scene.fog = new T.Fog(0xffffff, 30, 90)
const tex = new T.Texture(); tex.colorSpace = T.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 16
const { floor, wall, wall2 } = createTiles(renderer, scene, tex), pieces = createPieces(scene), screen = createScreen(scene, tex), P = pieces.all

// ---------------------------------------------------------------- glazes
const onBoard = (c, r) => c >= -4 && c < 4 && r >= -4 && r < 4
const base = (c, r) => pic('hush', (c + r) & 1 ? 'dark' : 'light')
const sq = s => [s.charCodeAt(0) - 101, 4 - Number(s[1])]
// a patchwork of [share, picture, glaze]; the rest is plain
const mix = (rest, ...l) => (c, r) => {
  let h = hash(c, r, l.length)
  for (const [k, n, p] of l) { if (h < k) return pic(n, p, n === 'lemon' || n === 'wave' ? 0 : Math.floor(hash(c, r, 9) * 4)); h -= k }
  return pic('blank', rest)
}
const MILK = mix('cream', [0.16, 'star', 'cream'], [0.1, 'cross', 'cream'], [0.1, 'arcs', 'cream'], [0.1, 'blank', 'sky'], [0.06, 'sun', 'cobalt'])
const LEMON = mix('lemon', [0.09, 'star', 'lemon'], [0.07, 'lemon', 'cream'], [0.06, 'arcs', 'lemon'], [0.05, 'cross', 'cobalt'], [0.05, 'sun', 'lemon'])
const COBALT = mix('cobalt', [0.12, 'star', 'cobalt'], [0.08, 'arcs', 'cobalt'], [0.07, 'cross', 'cream'], [0.06, 'blank', 'sky'], [0.05, 'lemon', 'cream'])
const SKY = mix('sky', [0.14, 'wave', 'sky'], [0.1, 'star', 'cream'], [0.08, 'cross', 'sky'], [0.07, 'arcs', 'sky'], [0.05, 'lemon', 'cream'])
const CORAL = mix('coral', [0.13, 'sun', 'coral'], [0.1, 'arcs', 'coral'], [0.08, 'star', 'coral'], [0.06, 'cross', 'lemon'], [0.04, 'blank', 'lemon'])
const ORNATE = mix('cream', [0.34, 'star', 'cream'], [0.16, 'lemon', 'cream'], [0.2, 'cross', 'cream'], [0.15, 'sun', 'cobalt'], [0.15, 'arcs', 'cream'])

// ---------------------------------------------------------------- what is written on the walls
const row = r => -1 - r, mid = c => c >= -4 && c < 4 // rows are counted from the floor; the words are 8 tiles wide
const words = (lines, top, glaze, fill, o = {}) => (c, r) => {
  const i = top - row(r), line = lines[i]
  if (line !== undefined && c >= -4 && c < 6) {
    const ch = line[c + 4 - (o.in ?? 0)]
    if (ch === '~') return pic('pawn', o.icon ?? glaze)
    if (ch === '*') return pic('lemon', 'cream')
    if (ch && ch !== ' ') return pic(ch, Array.isArray(glaze) ? glaze[i] : glaze)
  }
  return fill ? fill(c, r) : null
}
const START = -9, still = { speed: 0, dur: 0 }, outside = f => (c, r) => onBoard(c, r) ? null : f(c, r)
floor.turn(START, (c, r) => onBoard(c, r) ? base(c, r) : MILK(c, r), still)
wall.turn(START, words(['WHITE', 'MOVES', 'FIRST'], 4, 'cobalt', MILK, { in: 2 }), still)
wall2.turn(START, words(['USE', 'THE', 'C-FILE'], 4, 'lemon', COBALT, { in: 2 }), still)
const mark = (a, b, s, n, p) => {
  const [c, r] = sq(s), one = f => (x, z) => x === c && z === r ? f(x, z) : null
  floor.turn(a, one(() => pic(n, p)), { speed: 0, dur: 0.36 }); if (b) floor.turn(b, one(base), { speed: 0, dur: 0.36 })
}

// 1. White hits, you hit back: the whole world turns lemon from c5
const [cx, cz] = at('c5'), BACK = ['NOW', 'HIT', 'BACK']
wall.turn(2.0, (c, r) => mid(c) && row(r) <= 4 && row(r) >= 2 ? words(BACK, 4, 'lemon', MILK, { in: 1 })(c, r) : null, { from: [-4, -5.5], speed: 26, dur: 0.4 })
mark(4.0, 0, 'c5', 'c5_', 'lemon')
floor.turn(4.02, outside(LEMON), { from: [cx, cz], speed: 17, dur: 0.55 })
const title = words(['SICILIAN', 'DEFENSE~'], 11, 'cobalt', null, { icon: 'lemon' }), promise = words(['LEARN IT', 'IN 56 **', 'SECONDS~'], 5, ['cobalt', 'coral', 'cobalt'], null, { icon: 'coral' })
wall.turn(4.3, (c, r) => {
  const R = row(r), k = c + 4
  if (mid(c) && R >= 6 && R <= 9) return pic(`m${9 - R}${k}`, 'cream')
  return title(c, r) || promise(c, r) || (R === 12 ? pic(k & 1 ? 'star' : 'sun', k & 1 ? 'cream' : 'lemon') : LEMON(c, r))
}, { from: [cx, 0], speed: 15, dur: 0.6 })

// 2. the poster turns into the lesson itself. The screen is 8 x 5 tiles, rows 5 to 9
const onScreen = (c, r) => mid(c) && row(r) >= 5 && row(r) <= 9 ? cell(c + 4, 9 - row(r)) : null
wall.turn(7.75, (c, r) => onScreen(c, r) || words(['PLAY', 'THE', 'LESSON'], 12, 'cobalt', LEMON)(c, r), { from: [-4, -13], speed: 22, dur: 0.55 })

// 3. the center
wall.turn(11.9, words(['FIGHT', 'FOR THE', 'CENTER'], 3, 'cobalt', LEMON, { in: 1 }), still)
floor.lifts.push({ f: (c, r) => (c === -1 || c === 0) && (r === -1 || r === 0), h: 0.42, a: 12.5, b: 13.9, lag: (c, r) => hash(c, r) * 0.2 })
floor.turn(11.9, (c, r) => onBoard(c, r) ? base(c, r) : null, still); mark(12.45, 0, 'c5', 'c5_', 'lemon')
mark(12.5, 14.0, 'd5', 'd5', 'sky'); mark(12.56, 14.05, 'e5', 'e5', 'sky'); mark(12.5, 13.5, 'd4', 'd4', 'sky'); mark(12.6, 14.1, 'e4', 'e4_', 'sky')
mark(14.0, 17.0, 'd4', 'aim', 'lemon')

// 4. the trade
wall.turn(15.9, words(['TRADE', 'ONE', 'PAWN'], 3, 'coral', LEMON, { in: 1 }), { from: [-4, -4], speed: 24, dur: 0.45 })
mark(17.5, 18.6, 'd4', 'blank', 'lemon')
mark(21.0, 0, 'c8', 'blank', 'lemon')
for (let i = 7; i >= 2; i--) mark(21.0 + (8 - i) * 0.083, 0, 'c' + i, i === 2 ? 'aim' : 'chev', i === 2 ? 'coral' : 'lemon')

// 5. time
wall.turn(22.9, words(['DON’T', 'LOSE', 'TIME'], 3, 'lemon', COBALT, { in: 2 }), still); floor.turn(22.99, (c, r) => onBoard(c, r) ? base(c, r) : COBALT(c, r), still)
mark(25.0, 26.9, 'f6', 'f6_', 'lemon'); mark(25.25, 26.95, 'e4', 'aim', 'coral')

// 6. two plans
wall.turn(26.85, words(['NAJDORF', 'OR', 'DRAGON'], 3, ['cobalt', 'cream', 'coral'], SKY), { from: [0, -1], speed: 24, dur: 0.45 }); floor.turn(26.85, outside(SKY), { from: [1.5, -1.5], speed: 24, dur: 0.45 })
wall.turn(28.0, (c, r) => mid(c) && row(r) < 3 && row(r) > 0 ? SKY(c, r) : null, { from: [-4, -4], speed: 26, dur: 0.4 })
mark(28.5, 30.4, 'a6', 'a6_', 'lemon'); mark(29.25, 30.45, 'b5', 'b5', 'lemon')
wall.turn(30.5, words(['DRAGON'], 3, 'lemon', CORAL, { in: 1 }), { from: [2, 0], speed: 22, dur: 0.5 }); floor.turn(30.5, outside(CORAL), { from: [2.5, -2.5], speed: 20, dur: 0.5 })
mark(30.5, 33, 'g6', 'g6_', 'lemon'); mark(31.5, 33.02, 'g7', 'g7_', 'lemon')
for (const [i, s] of ['e5', 'd4'].entries()) mark(31.72 + i * 0.12, 33.05 + i * 0.05, s, 'diag', 'lemon')

// 7. how to use it
const head = (lines, glaze) => words(lines, 12, glaze, () => pic('blank', 'cream')), top2 = (c, r) => row(r) >= 11 && row(r) <= 12 && mid(c)
const headline = (t, lines, glaze) => wall.turn(t, (c, r) => top2(c, r) ? head(lines, glaze)(c, r) : null, { from: [-4, -13], speed: 30, dur: 0.4 })
wall.turn(32.55, (c, r) => onScreen(c, r) || (top2(c, r) ? head(['DRAG TO', 'SPIN IT'], 'coral')(c, r) : ORNATE(c, r)), { from: [0, 0], speed: 20, dur: 0.5 })
headline(35.95, ['SCROLL', 'TO ZOOM'], 'cobalt'); headline(37.95, ['TAP ANY', 'PIECE'], 'coral'); headline(40.95, ['SWITCH', 'TO 2D'], 'cobalt')
// 8. the quiz
wall.turn(42.85, (c, r) => onScreen(c, r) ? null : words(['NOW IT’S', 'YOUR', 'MOVE'], 12, 'cobalt', LEMON)(c, r), { from: [0, -13], speed: 22, dur: 0.45 })
// 9. the right answer: the first wave again, then back to the first picture
wall.turn(48.0, words(['SICILIAN', 'DEFENSE~'], 4, 'cobalt', LEMON, { icon: 'cream' }), { from: [-2.6, -6.4], speed: 18, dur: 0.6 }); floor.turn(47.4, (c, r) => onBoard(c, r) ? base(c, r) : LEMON(c, r), still)
// the curtain call: all the worlds once more, one on every second beat
for (const [t, fill, glaze, icon, w, f] of [[51, CORAL, 'lemon', 'cream', [-5, -2], [-4, 0]], [52, SKY, 'coral', 'cobalt', [5, -2], [4, 0]], [53, COBALT, 'lemon', 'cream', [0, 0], [0, -4]]]) {
  wall.turn(t, words(['SICILIAN', 'DEFENSE~'], 4, glaze, fill, { icon }), { from: w, speed: 24, dur: 0.45 }); floor.turn(t, outside(fill), { from: f, speed: 24, dur: 0.45 })
}
// the last picture: the poster again, and its last three lines land on the last three notes
const lastRows = ['PLAY IT*', 'IN YOUR~', 'BROWSER~'], mural = (c, r) => mid(c) && row(r) >= 6 && row(r) <= 9 ? pic(`m${9 - row(r)}${c + 4}`, 'cream') : null
wall.turn(54.0, (c, r) => mural(c, r) || title(c, r) || (row(r) === 12 ? pic(c & 1 ? 'star' : 'sun', c & 1 ? 'cream' : 'lemon') : LEMON(c, r)), { from: [0, 0], speed: 18, dur: 0.55 }); floor.turn(54.0, outside(LEMON), { from: [0, -4], speed: 24, dur: 0.45 })
for (const [i, t] of [55.5, 55.75, 56.0].entries()) wall.turn(t - 0.4, (c, r) => row(r) === 5 - i && mid(c) ? words(lastRows, 5, ['cobalt', 'cobalt', 'coral'], null, { icon: i === 1 ? 'cream' : 'lemon' })(c, r) : null, { from: [-4, i - 5.5], speed: 44, dur: 0.22 })
floor.seal(); wall.seal(); wall2.seal()

// ---------------------------------------------------------------- moves
const hop = (home, a, b, to, o = {}) => P[home].acts.push({ kind: 'hop', a, b, to, ...o }), fly = (home, t, v, w) => P[home].acts.push({ kind: 'fly', t, v, w })
const hit = (t, s, a = 0.2, v = 13, k = 2.2) => { const [x, z] = at(s); floor.pulses.push({ t, x, z, a, v, k }) }
hop('e2', -0.35, 0.5, 'e4', { h: 2.1 }); hit(0.5, 'e4', 0.16)
hop('c7', 2.5, 4.0, 'c5', { h: 3.0, top: 0.6, lean: 0.22 }); hit(4.0, 'c5', 0.34, 15, 1.6); wall.pulses.push({ t: 4.3, x: cx, z: 0, a: 0.3, v: 15, k: 1.2 })
P.c7.acts.push({ kind: 'set', t: 11.89, to: 'c7' }); hop('c7', 12.05, 12.45, 'c5', { h: 1.2 }); hit(12.45, 'c5', 0.1)
hop('g1', 15.55, 16.0, 'f3', { h: 1.7 }); hit(16.0, 'f3', 0.06)
hop('d7', 16.15, 16.5, 'd6', { h: 0.8 }); hit(16.5, 'd6', 0.05)
hop('d2', 16.6, 17.0, 'd4', { h: 1.0 }); hit(17.0, 'd4', 0.06)
hop('c7', 17.1, 17.5, 'd4', { h: 1.5 }); hit(17.5, 'd4', 0.14); fly('d2', 17.46, [3.4, 6.4, 4.2], [7, -9])
hop('g1', 17.85, 18.3, 'd4', { h: 1.9 }); hit(18.3, 'd4', 0.12); fly('c7', 18.26, [-4.2, 6.2, 3.0], [6, 9])
// later the bishop and the knight leave, and the rook takes the c-file; the next scene starts from the real position again
hop('c8', 19.6, 20.0, 'e6', { h: 1.5 }); hit(20.0, 'e6', 0.06); hop('b8', 20.05, 20.5, 'd7', { h: 1.5 }); hit(20.5, 'd7', 0.06)
hop('a8', 20.6, 21.0, 'c8', { h: 0.9 }); hit(21.0, 'c8', 0.2)
for (const s of ['c8', 'b8', 'a8']) P[s].acts.push({ kind: 'set', t: 22.99995, to: s })
hop('g8', 23.2, 25.0, 'f6', { h: 2.5, top: 0.62, lean: 0.3 }); hit(25.0, 'f6', 0.26, 14, 1.8)
hop('b1', 27.1, 27.5, 'c3', { h: 1.7 }); hit(27.5, 'c3', 0.06)
hop('a7', 28.1, 28.5, 'a6', { h: 0.9 }); hit(28.5, 'a6', 0.12); hop('a7', 30.5, 30.85, 'a7', { h: 0.8 })
hop('g7', 30.0, 30.5, 'g6', { h: 1.1 }); hit(30.5, 'g6', 0.2); hop('f8', 31.0, 31.5, 'g7', { h: 1.4 }); hit(31.5, 'g7', 0.16)
for (const [t, x, z] of [[51, -4, 0], [52, 4, 0], [53, 0, -4]]) floor.pulses.push({ t, x, z, a: 0.2, v: 15, k: 1.6 })
wall.pulses.push({ t: 54.3, x: 0, z: 0, a: 0.25, v: 16, k: 1.2 }, { t: 56.0, x: 0, z: -7.5, a: 0.3, v: 14, k: 1.1 })
// the finale: everybody falls back into place
const reach = k => { const [x, z] = at(k); return Math.hypot(x, z * 0.4) }, LANDS = []
Object.keys(P).sort((a, b) => reach(a) - reach(b)).forEach((k, i) => { const b = 49.0 + i * 0.039 + hash(i) * 0.02; P[k].acts.push({ kind: 'gone', t: 33 }, { kind: 'drop', a: b - 0.62, b, h: 11 }); LANDS.push(b) })

// ---------------------------------------------------------------- arrows of glazed clay
const arrow = (from, to, t0, t1, color, short = 0.42) => {
  const [x0, z0] = at(from), [x1, z1] = at(to), L = Math.hypot(x1 - x0, z1 - z0) - short, a = 0.11, b = 0.29, g = new T.Group()
  const build = l => {
    const h = Math.min(0.46, l), q = new T.Shape()
    q.moveTo(-a, 0); for (const p of [[-a, l - h], [-b, l - h], [0, l], [b, l - h], [a, l - h], [a, 0]]) q.lineTo(...p); q.closePath()
    return new T.ExtrudeGeometry(q, { depth: 0.07, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 }).rotateX(Math.PI / 2)
  }
  const mesh = new T.Mesh(build(L), new T.MeshStandardMaterial({ color, roughness: 0.22 })); mesh.castShadow = mesh.receiveShadow = true
  g.add(mesh); g.position.set(x0, 0.13, z0); g.rotation.y = Math.atan2(x1 - x0, z1 - z0); g.visible = false; scene.add(g)
  let was = -1
  return t => { const k = inOut((t - t0) / 0.3) * (1 - inOut((t - t1) / 0.2)); g.visible = k > 0.02; if (g.visible && Math.abs(k - was) > 1e-4) { mesh.geometry.dispose(); mesh.geometry = build(Math.max(0.12, L * k)); was = k } }
}
const arrows = [arrow('c5', 'd4', 14.0, 15.8, 0xec4a26, 0.28), arrow('f6', 'e4', 25.25, 26.8, 0xec4a26, 0.62), arrow('a6', 'b5', 29.0, 30.3, 0x1739ad, 0.3), arrow('g7', 'e5', 31.65, 32.9, 0xffbf12, 0.2)]

// ---------------------------------------------------------------- camera
const pchip = (ts, vs) => { // smooth, never overshoots
  const n = ts.length, d = [], m = new Array(n).fill(0)
  for (let i = 0; i < n - 1; i++) d[i] = (vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i])
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i], a = 2 * h1 + h0, b = h1 + 2 * h0; m[i] = (a + b) / (a / d[i - 1] + b / d[i]) }
  return t => {
    if (t <= ts[0]) return vs[0]; if (t >= ts[n - 1]) return vs[n - 1]
    let i = 0; while (t > ts[i + 1]) i++
    const h = ts[i + 1] - ts[i], s = (t - ts[i]) / h, s2 = s * s, s3 = s2 * s
    return vs[i] * (2 * s3 - 3 * s2 + 1) + h * m[i] * (s3 - 2 * s2 + s) + vs[i + 1] * (-2 * s3 + 3 * s2) + h * m[i + 1] * (s3 - s2)
  }
}
// a key: time, point to look at, azimuth, polar angle, distance, extras (fov, roll, aperture, focus shift)
const KEYS = ['x', 'y', 'z', 'az', 'pol', 'dist', 'fov', 'roll', 'ap', 'df']
const rig = keys => {
  const ts = keys.map(k => k[0]), rows = keys.map(([, p, az, pol, dist, o]) => ({ fov: 22, roll: 0, ap: 0, df: 0, x: p[0], y: p[1], z: p[2], az, pol, dist: Math.log(dist), ...o })), c = {}
  for (const f of KEYS) c[f] = pchip(ts, rows.map(r => r[f]))
  return t => { const v = {}; for (const f of KEYS) v[f] = c[f](t); v.dist = Math.exp(v.dist); return v }
}
const Q = Math.PI / 2, HEAD = [[0, 8, -6], 0, Q, 5 / Math.tan(11 * Math.PI / 180)] // straight at the wall: the frame is 8 x 10 tiles
const FIRST = [[-0.35, 2.15, -1.5], -0.34, 1.27, 22.5, { ap: 0.16, df: -1.5 }]
const camA = rig([
  [0, ...FIRST],
  [1.9, [-0.45, 2.15, -1.5], -0.2, 1.26, 21.2, { ap: 0.16, df: -1.5 }],
  [2.6, [-0.8, 2.3, -1.8], 0.12, 1.34, 19, { ap: 0.14 }],
  [3.75, [-1.0, 2.35, -1.6], 0.26, 1.38, 17, { ap: 0.14, roll: -0.02 }],
  [4.06, [-1.0, 2.2, -1.5], 0.28, 1.35, 16.5, { ap: 0.12, roll: -0.02 }],
  [5.05, ...HEAD], [11.0, ...HEAD], [11.9, [1.62, 7.7, -6], 0, Q, 7.4],
])
const camB = rig([
  [11.9, [0, 0, 0.1], -0.05, 0.54, 20.5],
  [12.5, [0, 0.4, -0.8], -0.10, 0.66, 27],
  [13.4, [0, 0.95, -1.8], -0.16, 1.0, 29],
  [15.4, [-0.1, 0.95, -1.8], 0.08, 1.02, 27.5],
  [16.0, [0, 0.9, -1.8], 0.14, 1.0, 28],
  [18.5, [0.1, 0.9, -1.8], 0.28, 1.0, 26.5],
  [19.3, [-0.6, 0.6, 0], 1.9, 0.9, 24, { fov: 24 }],
  [20.1, [-0.9, 0.55, -0.5], Math.PI, 1.1, 20.5, { fov: 34, ap: 0.04 }],
  [21.5, [-1.05, 0.72, -0.5], Math.PI, 1.1, 19.8, { fov: 34, ap: 0.04 }],
  [23.0, [-1.15, 0.85, -0.45], Math.PI, 1.11, 19.2, { fov: 34, ap: 0.04 }],
])
const camC = rig([
  [23, [1.9, 1.5, -2.2], 0.75, 1.42, 10.5, { ap: 0.12 }],
  [24.5, [1.3, 2.1, -2.0], 0.1, 1.36, 15.2, { ap: 0.12 }],
  [25.05, [0.8, 1.7, -1.7], -0.02, 1.27, 18.6, { ap: 0.1 }],
  [26.7, [0.45, 1.2, -1.8], -0.14, 1.17, 22, { ap: 0.1 }],
  [27.5, [-0.3, 0.5, -1.6], -0.1, 1.0, 28],
  [28.3, [-0.95, 1.25, -2.2], -0.24, 1.12, 24.5, { ap: 0.1 }],
  [30.2, [-0.75, 1.25, -2.2], -0.14, 1.14, 23.6, { ap: 0.1 }],
  [31.0, [0.4, 1.3, -2.1], 0.16, 1.13, 22.5, { ap: 0.1 }],
  [32.3, [0.3, 1.3, -2.1], 0.26, 1.15, 21.5, { ap: 0.1 }],
  [33.1, ...HEAD], [48.0, ...HEAD],
  [49.3, [0, 1.3, -1.8], 0, 1.14, 29.5],
  [51.2, [0, 1.25, -1.8], 0.1, 1.12, 28.5],
  [53.9, [-0.2, 1.45, -1.8], -0.12, 1.17, 27.8],
  [55.1, HEAD[0], 0, Q, HEAD[3] * 1.04], [58.5, ...HEAD],
])
const jolts = [[0.5, 0.5], [4, 1.2], [17.5, 0.5], [18.3, 0.35], [21, 0.5], [25, 0.9], [30.5, 0.7], [49.05, 0.4], [56.0, 0.6]]
const jolt = t => { let v = 0; for (const [a, k] of jolts) if (t >= a) v += k * Math.exp(-(t - a) * 8); return v }
const HAZE = [[0, 0xe9efec], [3.95, 0xe9efec], [4.8, 0xffdf8a], [22.9, 0xffdf8a], [22.92, 0xa9c6ef], [26.9, 0xa9c6ef], [27.4, 0xd3e6f7], [30.5, 0xd3e6f7], [31, 0xff9a78], [32.6, 0xff9a78], [33, 0xf3ead8], [47, 0xffdf8a], [51, 0xffdf8a], [51.5, 0xff9a78], [52, 0xff9a78], [52.5, 0xd3e6f7], [53, 0xd3e6f7], [53.5, 0xa9c6ef], [54, 0xa9c6ef], [54.6, 0xffdf8a], [60, 0xffdf8a]].map(([t, c]) => [t, new T.Color(c)])
const haze = new T.Color(), vec = (x, y, z) => new T.Vector3(x, y, z)
function shot(t) {
  const c = (t < 11.9 ? camA : t < 23 ? camB : camC)(t), sp = Math.sin(c.pol), sh = jolt(t) * c.dist * 0.0035, face = smooth(0.08, 0, Math.abs(c.pol - Q) + Math.abs(c.az)), live = c.dist * (1 - face)
  const look = vec(c.x + Math.sin(t * 1.1) * 0.0016 * live + Math.sin(t * 88) * sh, c.y + Math.sin(t * 1.5 + 2) * 0.0013 * live + Math.sin(t * 73 + 1) * sh, c.z)
  const pos = vec(look.x + c.dist * sp * Math.sin(c.az), look.y + c.dist * Math.cos(c.pol), look.z + c.dist * sp * Math.cos(c.az)), turned = t < 23 ? smooth(18.75, 19.65, t) : 0, behind = turned > 0.5, sa = lerp(-0.71, -2.51, turned)
  let i = 0; while (i < HAZE.length - 2 && t > HAZE[i + 1][0]) i++
  haze.copy(HAZE[i][1]).lerp(HAZE[i + 1][1], smooth(HAZE[i][0], HAZE[i + 1][0], t))
  return {
    pos, look, fov: c.fov, roll: c.roll, focus: c.dist + c.df, ap: c.ap, dist: c.dist, centre: vec(c.x * 0.6, Math.max(0, c.y - 0.5), lerp(c.z * 0.7 - 0.6, 1.5, turned)), radius: 10.5,
    sun: vec(0.95 * Math.sin(sa), 0.95, 0.95 * Math.cos(sa)), sunI: 2.5, domeI: 1.35, front: behind ? -1 : 1, ca: 0.01 + jolt(t) * 0.05, vig: 1 - 0.7 * face,
  }
}

// ---------------------------------------------------------------- the lesson's screen: which part of the page is shown, and how large
const full = [0, 0, 1280, 800], R = (x, y, s) => [x, y, s, s], quiz = [30, 170, 520, 455]
const VIEWS = [ // time, page rectangle, width and height on the wall, centre height, lift
  [8.0, full, 8, 5, 7.5, 0], [33.2, full, 8, 5, 7.5, 0], [33.55, full, 8, 5, 7.5, 0.1],
  [34.0, R(548, 20, 680), 8, 8, 7, 0.16], [36.0, R(548, 20, 680), 8, 8, 7, 0.16], [37.8, R(586, 34, 620), 8, 8, 7, 0.16], [38.6, R(586, 34, 620), 8, 8, 7, 0.16],
  [39.4, R(628, 126, 520), 8, 8, 7, 0.16], [40.8, R(628, 126, 520), 8, 8, 7, 0.16], [41.35, R(548, 20, 680), 8, 8, 7, 0.16], [42.35, R(548, 20, 680), 8, 8, 7, 0.16],
  [42.95, full, 8, 5, 7.5, 0.06], [43.7, full, 8, 5, 7.5, 0.06], [44.35, quiz, 8, 7, 6.5, 0.16], [47.4, quiz, 8, 7, 6.5, 0.16], [47.86, full, 8, 5, 7.5, 0.03], [47.96, full, 8, 5, 7.5, 0], [60, full, 8, 5, 7.5, 0]]
const view = t => {
  let i = 0; while (i < VIEWS.length - 2 && t > VIEWS[i + 1][0]) i++
  const a = VIEWS[i], b = VIEWS[i + 1], k = inOut((t - a[0]) / (b[0] - a[0])), m = j => lerp(a[j], b[j], k)
  return { rect: a[1].map((v, j) => lerp(v, b[1][j], k)), w: m(2), h: m(3), y: m(4), z: m(5) }
}
const takeAt = t => t >= 43 && t < 49.2 ? 'quiz' : Object.keys(TAKES).find(k => t >= TAKES[k][0] - 0.6 && t < TAKES[k][1])
const solid = t => (t > 8.95 && t < 11.9) || (t > 33.45 && t < 47.97) // before and after this the tiles carry the screen

// ---------------------------------------------------------------- one instant of the film
function pose(t) {
  const s = shot(t), b = t > 18.9 && t < 23
  floor.update(t)
  wall2.group.visible = b && t > 19.3; if (wall2.group.visible) wall2.update(t)
  wall.group.visible = !(b && (t > 19.3 || s.pos.z < -2)); if (wall.group.visible) wall.update(t)
  pieces.update(t, (c, r) => floor.get(c, r)?.up ?? 0); for (const f of arrows) f(t)
  const on = solid(t); screen.g.visible = on
  if (on) { const v = view(t); screen.set({ x: 0, y: v.y, w: v.w, h: v.h, z: Math.max(0.012, v.z), rect: [v.rect[0] / 1280, v.rect[1] / 800, v.rect[2] / 1280, v.rect[3] / 800], rad: 0.16 * clamp(v.z * 12) }) }
  scene.environmentRotation.y = 2.2 * smooth(55.8, 59.5, t) // the light of the sky glides over the glaze of the last poster
  scene.background = haze; scene.fog.color.copy(haze); scene.fog.near = s.dist + 14; scene.fog.far = s.dist + 46
  return s
}
let shown = ''
const hands = {}
async function ui(t) { // the right frame of the filmed lesson
  const k = takeAt(t); if (!k) return
  hands[k] ??= await (await fetch(`/ui/${k}.json`)).json()
  const f = clamp(Math.round((t - hands[k].a) * FPS), 0, hands[k].n - 1), name = `${k}/${String(f).padStart(5, '0')}`
  if (name === shown) return
  shown = name; const b = await createImageBitmap(await (await fetch(`/ui/${name}.jpg`)).blob()); tex.image?.close?.(); tex.image = b; tex.needsUpdate = true
}
const pv = new T.Vector3(), eye = new T.PerspectiveCamera(), OPEN = 0.55
async function renderFrame(f, n = 32) {
  const t = f / FPS, groups = Math.min(n, 12), cut = CUTS.find(c => c > t + 1e-6 && c < t + OPEN / FPS), s0 = shot(t)
  await ui(t); eng.begin()
  for (let i = 0, g = -1; i < n; i++) {
    const q = Math.floor(i / n * groups), clip = v => cut ? Math.min(v, cut - 1e-4) : v
    if (q !== g) { g = q; pose(clip(t + (g + 0.5) / groups * OPEN / FPS)) }
    eng.sample(shot(clip(t + i / n * OPEN / FPS)), i, n, f)
  }
  const c = eng.ink.getContext('2d'), k = takeAt(t); c.clearRect(0, 0, W, H)
  let hand = null
  if (k && hands[k] && solid(t) && t < 47.4) { // the hand, where the real pointer was
    eye.fov = s0.fov; eye.aspect = W / H; eye.position.copy(s0.pos); eye.lookAt(s0.look); eye.updateProjectionMatrix(); eye.updateMatrixWorld()
    const h = hands[k], p = h.path[clamp(Math.round((t - h.a) * FPS), 0, h.n - 1)], v = view(t)
    pv.set(-v.w / 2 + (p[0] - v.rect[0]) / v.rect[2] * v.w, v.y + v.h / 2 - (p[1] - v.rect[1]) / v.rect[3] * v.h, -6 + v.z).project(eye); hand = [(pv.x + 1) / 2 * W, (1 - pv.y) / 2 * H]
  }
  drawInk(c, t, hand); eng.finish(s0, f)
}
// frames leave in parallel and carry their number; the other side puts them in order
const away = new Set()
async function send(url, i) {
  while (away.size > 5) await Promise.race(away)
  const p = fetch(`${url}/${i}`, { method: 'POST', body: eng.pixels().slice() }).then(() => away.delete(p)); away.add(p)
}
window.film = { DUR, LANDS, renderFrame, send, flush: () => Promise.all(away), ready: true }
