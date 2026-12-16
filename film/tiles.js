// Paint for the ceramic tiles. Every picture is stored as ink weights (red, green, blue = colour 1, 2, 3 of a palette),
// so one drawing can be fired in any glaze.
import * as T from 'three'
const S = 512, TAU = Math.PI * 2
const C1 = '#f00', C2 = '#0f0', C3 = '#00f', BG = '#000'
export const PAL = { // background, colour 1, 2, 3
  cream: ['#f6ecd6', '#1a3fb4', '#ffbe12', '#1f7a52'],
  cobalt: ['#1739ad', '#f8eed8', '#ffc21a', '#6ea4ff'],
  lemon: ['#ffbf12', '#14256e', '#fff3d6', '#ee5a24'],
  coral: ['#ec4a26', '#fff0d8', '#ffc21a', '#5d1030'],
  sky: ['#b5d3f2', '#1a3fb4', '#fff6e4', '#ffbe12'],
  light: ['#ece1c8', '#c9d0dc', '#ddd2b8', '#1a3fb4'],
  dark: ['#1b3da6', '#2a52c6', '#16338f', '#f8eed8'],
  whiteout: ['#fbf4e4', '#1a3fb4', '#ec4a26', '#ffbe12'],
}
export const PN = Object.keys(PAL)
export const LAYER = {}

const draws = []
const layer = (name, f) => { LAYER[name] = draws.length; draws.push(f) }
const font = (w, s, st = 'normal') => `${w} ${st === 'normal' ? '' : ''}${s}px Anybody`
// a letter drawn to fill its tile, like enamel type
const glyph = (ch, o = {}) => c => {
  const { box = 388, x = S / 2, y = S / 2, ink = C1 } = o
  c.fontStretch = ch.length > 1 ? 'normal' : 'expanded'; c.font = font(900, 400); c.textBaseline = 'alphabetic'; c.textAlign = 'left'
  const m = c.measureText(ch), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  const narrow = 'I1!.’'.includes(ch), small = '.’-'.includes(ch), sy = small ? 1.15 : box / h, sx = narrow || small ? sy : Math.min((box - 14) / w, sy * 1.5)
  c.save(); c.translate(x, small ? (ch === '.' ? y + box / 2 - h / 2 : ch === '-' ? y : y - box / 2 + h / 2) : y); c.scale(sx, sy); c.fillStyle = ink; c.fillText(ch, -w / 2 + m.actualBoundingBoxLeft, h / 2 - m.actualBoundingBoxDescent); c.restore()
}
const petal = (c, r0, r1, w, ink) => { c.fillStyle = ink; c.beginPath(); c.moveTo(0, -r0); c.bezierCurveTo(w, -(r0 + (r1 - r0) * 0.35), w * 0.8, -(r0 + (r1 - r0) * 0.75), 0, -r1); c.bezierCurveTo(-w * 0.8, -(r0 + (r1 - r0) * 0.75), -w, -(r0 + (r1 - r0) * 0.35), 0, -r0); c.fill() }
const spin = (c, n, f, off = 0) => { for (let i = 0; i < n; i++) { c.save(); c.rotate((i + off) / n * TAU); f(i); c.restore() } }
const disc = (c, x, y, r, ink) => { c.fillStyle = ink; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill() }
const corners = (c, f) => { for (const [x, y] of [[0, 0], [S, 0], [S, S], [0, S]]) { c.save(); c.translate(x, y); f(); c.restore() } }
export const lemon = (c, x, y, s, a, leaf = true) => {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s)
  if (leaf) for (const [dx, r] of [[-70, -0.9], [62, 0.75]]) { c.save(); c.translate(dx * 0.4, -92); c.rotate(r); petal(c, 0, 150, 54, C3); c.strokeStyle = BG; c.lineWidth = 7; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -120); c.stroke(); c.restore() }
  c.fillStyle = C2; c.beginPath(); c.moveTo(0, -112); c.bezierCurveTo(96, -104, 118, 30, 46, 92); c.bezierCurveTo(30, 108, 18, 112, 10, 132); c.quadraticCurveTo(0, 144, -10, 132); c.bezierCurveTo(-18, 112, -30, 108, -46, 92); c.bezierCurveTo(-118, 30, -96, -104, 0, -112); c.fill()
  c.strokeStyle = C1; c.lineWidth = 11; c.lineCap = 'round'; c.stroke(); c.beginPath(); c.arc(8, -6, 66, 0.1, 1.25); c.stroke()
  for (const [u, v] of [[-34, -40], [-10, -62], [-44, -6], [-18, -22]]) disc(c, u, v, 6, C1)
  c.restore()
}
export const pawnPath = c => { c.beginPath(); c.arc(0, -128, 62, Math.PI * 0.72, Math.PI * 2.28); c.lineTo(62, -72); c.lineTo(62, -46); c.lineTo(34, -46); c.bezierCurveTo(38, 40, 62, 82, 104, 118); c.lineTo(112, 160); c.lineTo(-112, 160); c.lineTo(-104, 118); c.bezierCurveTo(-62, 82, -38, 40, -34, -46); c.lineTo(-62, -46); c.lineTo(-62, -72); c.closePath() }

layer('blank', () => {})
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789’!-.') layer(ch, glyph(ch))
for (const s of ['d4', 'e4', 'c5', 'f6', 'b5', 'a6', 'g7', 'g6', 'd5', 'e5', 'c2', 'c3', 'c4', 'c6', 'c7']) { layer(s, glyph(s, { box: 250 })); layer(s + '_', glyph(s, { box: 118, x: 78, y: 434 })) }
layer('pawn', c => { c.translate(S / 2, S / 2 + 8); c.scale(1.2, 1.2); pawnPath(c); c.fillStyle = C1; c.fill() })
layer('star', c => { // eight petals round a lemon heart
  corners(c, () => { disc(c, 0, 0, 92, C1); disc(c, 0, 0, 64, BG); disc(c, 0, 0, 34, C2) })
  c.translate(S / 2, S / 2); spin(c, 8, () => petal(c, 46, 226, 62, C1)); spin(c, 8, () => petal(c, 80, 186, 24, BG)); spin(c, 8, () => disc(c, 0, -214, 15, C2), 0.5); disc(c, 0, 0, 54, C2); disc(c, 0, 0, 20, C1)
})
layer('lemon', c => { corners(c, () => { disc(c, 0, 0, 66, C1); disc(c, 0, 0, 40, BG) }); lemon(c, S / 2 + 4, S / 2 + 34, 1.28, 0.32) })
layer('arcs', c => { for (const [x, y] of [[0, 0], [S, S]]) { for (const [r, k] of [[306, C1], [248, BG], [214, C2], [160, BG], [128, C1], [64, BG]]) disc(c, x, y, r, k) } })
layer('sun', c => { c.translate(S / 2, S / 2); spin(c, 16, i => petal(c, 96, i % 2 ? 196 : 236, 26, i % 2 ? C2 : C1)); disc(c, 0, 0, 92, C1); disc(c, 0, 0, 70, C2) })
layer('cross', c => { c.translate(S / 2, S / 2); spin(c, 4, () => { c.fillStyle = C1; c.beginPath(); c.moveTo(0, -256); c.lineTo(96, -160); c.lineTo(0, -64); c.lineTo(-96, -160); c.fill(); disc(c, 0, -160, 30, C2) }); spin(c, 4, () => petal(c, 50, 250, 50, C3), 0.5); disc(c, 0, 0, 40, C1) })
layer('wave', c => { c.lineWidth = 46; c.lineCap = 'round'; for (const [y, k] of [[90, C1], [218, C2], [346, C1], [474, C3]]) { c.strokeStyle = k; c.beginPath(); for (let x = -40; x <= S + 40; x += 8) c.lineTo(x, y + Math.sin(x / S * TAU * 2) * 36); c.stroke() } })
layer('hush', c => { // almost plain: the board
  c.translate(S / 2, S / 2); c.strokeStyle = C1; c.lineWidth = 9; c.strokeRect(-214, -214, 428, 428); spin(c, 4, () => petal(c, 40, 190, 40, C1), 0.5); spin(c, 4, () => petal(c, 40, 150, 26, C2))
})
layer('aim', c => { c.translate(S / 2, S / 2); for (const [r, k] of [[232, C1], [176, BG], [128, C1], [72, BG], [36, C1]]) disc(c, 0, 0, r, k) })
layer('chev', c => { c.translate(S / 2, S / 2); c.fillStyle = C1; for (const y of [-150, 10]) { c.beginPath(); c.moveTo(-190, y - 60); c.lineTo(0, y + 100); c.lineTo(190, y - 60); c.lineTo(190, y + 40); c.lineTo(0, y + 200); c.lineTo(-190, y + 40); c.fill() } })
layer('diag', c => { c.lineWidth = 80; c.strokeStyle = C1; for (let i = -3; i < 6; i++) { c.beginPath(); c.moveTo(i * 171 - 60, S + 60); c.lineTo(i * 171 + S + 60, -60); c.stroke() } })

// The mural: 8 x 4 tiles, one painting
export const MURAL = { w: 8, h: 4 }
const mural = () => {
  const cv = document.createElement('canvas'); cv.width = S * 8; cv.height = S * 4; const c = cv.getContext('2d'); c.fillStyle = BG; c.fillRect(0, 0, cv.width, cv.height)
  const X = cv.width / 2, Y = S * 2.95
  c.save(); c.translate(X, Y); for (let i = 0; i < 40; i++) { c.save(); c.rotate((i + 0.5) / 40 * TAU); c.fillStyle = i % 2 ? C2 : BG; c.beginPath(); c.moveTo(0, 0); c.lineTo(-210, -2700); c.lineTo(210, -2700); c.fill(); c.restore() } c.restore()
  for (const [r, k] of [[900, C1], [862, BG], [836, C2]]) disc(c, X, Y, r, k)
  // sea
  for (let j = 0; j < 4; j++) { const y = S * 3.2 + j * 120; c.fillStyle = j % 2 ? BG : C1; c.beginPath(); c.moveTo(0, S * 4); for (let x = 0; x <= cv.width; x += 16) c.lineTo(x, y + Math.abs(Math.sin(x / S * Math.PI + j * 0.8)) * -64); c.lineTo(cv.width, S * 4); c.fill() }
  // lemon branches, left and right
  for (const s of [-1, 1]) { c.save(); c.translate(X, 0); c.scale(s, 1); c.strokeStyle = C1; c.lineWidth = 34; c.lineCap = 'round'; c.beginPath(); c.moveTo(2080, 180); c.bezierCurveTo(1700, 120, 1300, 260, 1060, 620); c.stroke(); c.beginPath(); c.moveTo(1640, 200); c.bezierCurveTo(1560, 500, 1480, 700, 1440, 900); c.stroke()
    for (const [x, y, a, l] of [[1900, 170, 0.6, 330], [1760, 180, -0.5, 300], [1500, 260, -0.7, 330], [1330, 340, 2.6, 300], [1200, 460, -0.9, 320], [1580, 480, 1.7, 300], [1520, 640, -1.7, 280], [1960, 170, 2.9, 300]]) { c.save(); c.translate(x, y); c.rotate(a); petal(c, 0, l, 110, C3); c.strokeStyle = BG; c.lineWidth = 12; c.beginPath(); c.moveTo(0, -40); c.lineTo(0, -l * 0.8); c.stroke(); c.restore() }
    lemon(c, 1800, 560, 2.5, 0.2, false); lemon(c, 1430, 1080, 2.7, -0.15, false); lemon(c, 1060, 800, 2.0, 0.35, false); c.restore() }
  // the pawn
  c.save(); c.translate(X, S * 2.05); c.scale(5.3, 5.3); pawnPath(c); c.lineWidth = 22; c.strokeStyle = BG; c.stroke(); c.fillStyle = C1; c.fill()
  c.fillStyle = BG; c.globalAlpha = 1; c.beginPath(); c.arc(-14, -136, 38, Math.PI * 0.95, Math.PI * 1.5); c.lineWidth = 11; c.strokeStyle = BG; c.lineCap = 'round'; c.stroke(); c.beginPath(); c.moveTo(-22, 0); c.quadraticCurveTo(-30, 66, -66, 110); c.stroke(); c.lineWidth = 8; c.strokeStyle = C2; c.beginPath(); c.moveTo(-104, 126); c.lineTo(104, 126); c.stroke(); c.restore()
  return cv
}
for (let r = 0; r < 4; r++) for (let k = 0; k < 8; k++) layer(`m${r}${k}`, null)

export function paint(renderer) {
  const n = draws.length, data = new Uint8Array(S * S * 4 * n), cv = document.createElement('canvas'); cv.width = cv.height = S
  const c = cv.getContext('2d', { willReadFrequently: true }), big = mural()
  draws.forEach((f, i) => {
    c.reset(); c.fillStyle = BG; c.fillRect(0, 0, S, S); c.save()
    if (f) f(c); else { const name = Object.keys(LAYER)[i]; c.drawImage(big, name[2] * S, name[1] * S, S, S, 0, 0, S, S) }
    c.restore(); data.set(c.getImageData(0, 0, S, S).data, i * S * S * 4)
  })
  const t = new T.DataArrayTexture(data, S, S, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true
  return t
}
