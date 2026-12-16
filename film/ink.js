// Flat things over the picture: enamel plates with words, and the hand.
import { PLATES, W, H } from './plan.js'
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const spring = t => t <= 0 ? 0 : 1 - Math.exp(-11 * t) * (Math.cos(15 * t) + 11 / 15 * Math.sin(15 * t))
const CLICKS = [10.5, 34.02, 38.75, 41.4, 43.55, 45, 46.5]
function plate(c, t, a, b, lines) {
  if (t < a || t > b + 0.22) return
  const s = lines.length > 1 ? 54 : 56; c.save(); c.font = `800 ${s}px Archivo`; c.letterSpacing = '-0.6px'
  const w = Math.max(...lines.map(l => c.measureText(l).width)) + 108, h = lines.length * s * 1.17 + 62, y = H - 76 - h / 2, k = t < b ? spring(t - a) : 1 - smooth(b, b + 0.2, t)
  c.translate(W / 2, y); c.scale(1, Math.max(0.001, k)) // it swings up like a sign on a hinge
  c.shadowColor = 'rgba(8,14,44,.42)'; c.shadowBlur = 34; c.shadowOffsetY = 14; c.fillStyle = '#14307f'; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 26); c.fill(); c.shadowColor = 'transparent'
  const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#1f48b8'); g.addColorStop(1, '#15348f'); c.fillStyle = g; c.fill()
  c.strokeStyle = '#fff3d9'; c.lineWidth = 4; c.beginPath(); c.roundRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 16); c.stroke()
  c.fillStyle = '#fff6e2'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; lines.forEach((l, i) => c.fillText(l, 0, (i - (lines.length - 1) / 2) * s * 1.17 + s * 0.35)); c.restore()
}
export function drawInk(c, t, hand) {
  for (const [a, b, l] of PLATES) plate(c, t, a, b, l)
  if (!hand) return
  const p = CLICKS.reduce((v, k) => Math.max(v, smooth(k - 0.09, k, t) * (1 - smooth(k + 0.06, k + 0.2, t))), t > 34.02 && t < 36 ? 1 : 0), s = 4.6 * (1 - p * 0.15)
  c.save(); c.translate(hand[0] - 3, hand[1] - 2); c.scale(s, s); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 18; c.shadowOffsetY = 7
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 17.2); c.lineTo(4.1, 13.5); c.lineTo(6.9, 19.9); c.lineTo(9.9, 18.6); c.lineTo(7.2, 12.4); c.lineTo(12.6, 12.1); c.closePath()
  c.fillStyle = '#fff'; c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 1.2; c.lineJoin = 'round'; c.strokeStyle = '#0b1226'; c.stroke(); c.restore()
}
