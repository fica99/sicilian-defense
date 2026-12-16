// The set: a chessboard laid into a floor of glazed tiles, a tiled wall behind each side, and the lesson's own pieces.
// Every tile can turn over. What it shows is a list of [time, picture]; the state at any time is computed, never stored.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makePiece, gold } from '../src/models.js'
import { PAL, PN, LAYER, paint } from './tiles.js'
import { CURVE } from './engine.js'

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
export const inOut = k => (k = clamp(k), k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)
export const hash = (x, y = 0, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
export const pic = (name, pal = 'cream', rot = 0) => [LAYER[name] ?? LAYER.blank, PN.indexOf(pal), rot]
export const cell = (c, r) => [-1, c, r] // a piece of the lesson's screen

const D = 0.11
export function createTiles(renderer, scene, screenTex) {
  const layers = paint(renderer), uni = { uL: { value: layers }, uP: { value: PN.flatMap(k => PAL[k].map(h => { const c = new T.Color(h); return new T.Vector3(c.r, c.g, c.b) })) }, uScreen: { value: screenTex } }
  const mat = new T.MeshStandardMaterial({ roughness: 0.17, metalness: 0, envMapIntensity: 1 })
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 iA,iB;attribute vec2 iF;varying vec3 vO;varying vec3 vN0;flat varying vec3 vA,vB;flat varying vec2 vF;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vN0=normal;vA=iA;vB=iB;vF=iF;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;uniform sampler2DArray uL;uniform vec3 uP[${PN.length * 4}];uniform sampler2D uScreen;varying vec3 vO;varying vec3 vN0;flat varying vec3 vA,vB;flat varying vec2 vF;
      ${CURVE}float isScreen=0.;vec3 screenC=vec3(0.);float clay=0.;vec2 tuv=vec2(0.);
      float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `
      {vec2 p=vO.xz;vec3 k=vA;bool back=vO.y<0.;if(back){float a=vF.x*.78539816;vec2 d=vec2(cos(a),sin(a));p=2.*dot(d,p)*d-p;k=vB;}
       vec2 uv=p/.985+.5;tuv=uv;
       if(k.x<-.5){isScreen=1.;vec2 q=(vec2(k.y,k.z)+uv*.985+.0075)/vec2(8.,5.);screenC=unCurve(textureGrad(uScreen,vec2(q.x,q.y),dFdx(uv)/vec2(8.,5.),dFdy(uv)/vec2(8.,5.)).rgb);}
       vec2 dx=dFdx(uv),dy=dFdy(uv);float r=k.z;vec2 c=uv-.5;if(r>.5&&r<1.5)c=vec2(c.y,-c.x);else if(r>1.5&&r<2.5)c=-c;else if(r>2.5)c=vec2(-c.y,c.x);
       vec3 w=textureGrad(uL,vec3(c+.5,max(k.x,0.)),dx,dy).rgb;w/=max(1.,w.r+w.g+w.b);int b=int(k.y+.5)*4;if(isScreen>.5)b=0;
       vec3 g=uP[b]*(1.-w.r-w.g-w.b)+uP[b+1]*w.r+uP[b+2]*w.g+uP[b+3]*w.b;
       float e=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));float ink=1.-abs(2.*(w.r+w.g+w.b)-1.);
       g*=mix(.93,1.05,nn(uv*3.+vF.y*91.))*mix(.96,1.04,vF.y)*(1.-.10*smoothstep(.06,.0,e))*(1.-.10*ink);
       clay=smoothstep(.030,.024,abs(vO.y))*step(abs(vN0.y),.35);
       diffuseColor.rgb=mix(g,vec3(.50,.17,.085)*mix(.8,1.2,nn(vO.xz*40.+vO.y*60.)),clay);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness+.10*nn(tuv*5.+vF.y*37.),.9,clay);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
       {vec2 s=tuv*2.6+vF.y*53.;vec3 w=vec3(nn(s)-.5,0.,nn(s+31.)-.5)*.060+vec3(hh(vF.yy*7.)-.5,0.,hh(vF.yy*13.)-.5)*.030;normal=normalize(normal+(viewMatrix*vec4(w,0.)).xyz*(1.-clay)+(viewMatrix*vec4(w.xzy,0.)).xyz*(1.-clay));}`)
      .replace('#include <opaque_fragment>', `if(isScreen>.5&&clay<.5){float l=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);outgoingLight=screenC*mix(.35,1.,smoothstep(.2,.96,l));}\n#include <opaque_fragment>`)
  }
  const geo = new RoundedBoxGeometry(0.985, D, 0.985, 2, 0.02)
  const grout = new T.MeshStandardMaterial({ color: 0xcfc3ab, roughness: 0.95 })
  const M = new T.Matrix4(), Q = new T.Quaternion(), A = new T.Vector3(), P = new T.Vector3(), SC = new T.Vector3()
  // plane of tiles; local x, z are tile coordinates
  const sheet = (x0, x1, z0, z1, place) => {
    const list = []; for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) list.push({ x: x + 0.5, z: z + 0.5, c: x, r: z, rnd: hash(x, z, 5), ev: [] })
    const n = list.length, g = geo.clone(), at = k => { const a = new T.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); return a }
    const iA = at(3), iB = at(3), iF = at(2); g.setAttribute('iA', iA); g.setAttribute('iB', iB); g.setAttribute('iF', iF)
    const m = new T.InstancedMesh(g, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const group = new T.Group(), back = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), grout); back.position.set((x0 + x1) / 2, -D - 0.01, (z0 + z1) / 2); back.receiveShadow = true
    group.add(m, back); place(group); scene.add(group)
    const by = new Map(list.map(t => [t.c + ',' + t.r, t])), pulses = [], lifts = []
    return {
      group, list, pulses, lifts, get: (c, r) => by.get(c + ',' + r),
      // turn tiles over: f(c, r) gives a picture or nothing; the wave starts at `from` and runs `speed` tiles a second
      turn(t, f, { from = [0, 0], speed = 16, dur = 0.5, axis, jitter = 0.05 } = {}) {
        for (const q of list) { const p = f(q.c, q.r); if (!p) continue; const dx = q.x - from[0], dz = q.z - from[1], d = Math.hypot(dx, dz); q.ev.push({ t: speed ? t + d / speed + q.rnd * jitter : t, d: dur, p, ax: axis ?? (Math.abs(dx) > Math.abs(dz) ? 2 : 0), s: (Math.abs(dx) > Math.abs(dz) ? -dx : dz) >= 0 ? 1 : -1 }) }
      },
      seal() { for (const q of list) { q.ev.sort((a, b) => a.t - b.t); for (let i = 1; i < q.ev.length; i++) { const p = q.ev[i - 1]; if (p.d && q.ev[i].t < p.t + p.d) { p.d = Math.max(0.12, Math.min(p.d, q.ev[i].t - p.t)); q.ev[i].t = Math.max(q.ev[i].t, p.t + p.d) } } } },
      update(t) {
        for (let i = 0; i < n; i++) {
          const q = list[i]; let k = q.ev.length - 1; while (k > 0 && q.ev[k].t > t) k--
          const e = q.ev[k], prev = q.ev[k - 1]; let th = 0, a = e.p, b = e.p, ax = e.ax, up = 0
          if (prev && e.d && t < e.t + e.d) { const u = clamp((t - e.t) / e.d); th = Math.PI * backOut(u); up = Math.sin(Math.PI * clamp(u * 1.15)) * 0.52; a = prev.p; b = e.p }
          for (const w of pulses) { const d = Math.hypot(q.x - w.x, q.z - w.z) - (t - w.t) * w.v; if (t > w.t && d > -5 && d < 0.4) up += w.a * Math.exp(-(t - w.t) * (w.k ?? 2.2)) * Math.sin(clamp((0.4 - d) / 1.6) * Math.PI) }
          for (const w of lifts) if (w.f(q.c, q.r)) up += w.h * smooth(w.a, w.a + 0.25, t - (w.lag ? w.lag(q.c, q.r) : 0)) * (1 - smooth(w.b, w.b + 0.25, t))
          q.up = up; const an = ax * Math.PI / 4; Q.setFromAxisAngle(A.set(Math.cos(an), 0, Math.sin(an)), th * e.s); M.compose(P.set(q.x, -D / 2 + up, q.z), Q, SC.set(1, 1, 1)); m.setMatrixAt(i, M)
          iA.setXYZ(i, ...a); iB.setXYZ(i, ...b); iF.setXY(i, ax, q.rnd)
        }
        m.instanceMatrix.needsUpdate = iA.needsUpdate = iB.needsUpdate = iF.needsUpdate = true
      },
    }
  }
  const floor = sheet(-19, 19, -12, 24, () => {})
  const wall = sheet(-15, 15, -18, 0, g => { g.rotation.x = Math.PI / 2; g.position.z = -6 }) // row -1 is the lowest
  const wall2 = sheet(-15, 15, -15, 0, g => { g.matrixAutoUpdate = false; g.matrix.makeRotationY(Math.PI).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)).setPosition(0, 0, 7) })
  for (const [x, z, w, d] of [[0, -4, 8.07, 0.055], [0, 4, 8.07, 0.055], [-4, 0, 0.055, 8.07], [4, 0, 0.055, 8.07]]) { const b = new T.Mesh(new RoundedBoxGeometry(w, 0.1, d, 2, 0.02), gold); b.position.set(x, -0.02, z); b.castShadow = b.receiveShadow = true; scene.add(b) }
  return { floor, wall, wall2 }
}
const backOut = u => { const s = 1.25, v = u - 1; return 1 + (s + 1) * v * v * v + s * v * v }

// ---------------------------------------------------------------- pieces
export const at = sq => [sq.charCodeAt(0) - 100.5, 4.5 - Number(sq[1])]
export function createPieces(scene) {
  const all = {}, files = 'abcdefgh', back = 'rnbqkbnr'
  for (const [color, r1, r2] of [['w', 1, 2], ['b', 8, 7]]) for (let i = 0; i < 8; i++) for (const [type, r] of [[back[i], r1], ['p', r2]]) {
    const home = files[i] + r, g = makePiece({ type, color, square: home }), h = new T.Group(); h.add(g); g.position.set(0, 0, 0); scene.add(h)
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
    const m = g.children[0].material; m.envMapIntensity = 1
    if (color === 'b') { m.color.set(0x0d1120); m.roughness = 0.2; m.metalness = 0.1 } else { m.color.set(0xeadcc2); m.roughness = 0.22; m.metalness = 0 }
    all[home] = { g: h, home, type, color, acts: [] }
  }
  return {
    all,
    update(t, floorUp) {
      for (const k in all) {
        const p = all[k], [hx, hz] = at(p.home); let x = hx, z = hz, y = 0, rx = 0, rz = 0, s = 1, vis = true, air = false
        for (const a of p.acts) {
          if (a.kind === 'set') { if (t >= a.t) { [x, z] = at(a.to); y = 0; rx = rz = 0; s = 1; vis = true; air = false } continue }
          if (a.kind === 'hop') {
            const u = (t - a.a) / (a.b - a.a); if (u <= 0) continue
            const [tx, tz] = at(a.to); if (u >= 1) { x = tx; z = tz; y = 0; vis = true; rx = rz = 0; const q = t - a.b; if (q < 0.4) { const j = Math.exp(-q * 14) * Math.sin(q * 60) * 0.05 * (a.h ?? 1); rx = j * Math.sign(tz - hz || 1); rz = j * 0.6 } continue }
            const top = a.top ?? 0.5, go = inOut(clamp(u / (top + 0.16))), hgt = u < top ? 1 - (1 - u / top) ** 2.6 : 1 - ((u - top) / (1 - top)) ** 2.4, lean = Math.sin(Math.PI * clamp(u / (top + 0.16))) * (a.lean ?? 0.16)
            const dx = tx - x, dz = tz - z, L = Math.hypot(dx, dz) || 1; x += dx * go; z += dz * go; y = hgt * (a.h ?? 1); rx = dz / L * lean; rz = -dx / L * lean; air = true
          }
          if (a.kind === 'fly') { const u = t - a.t; if (u <= 0) continue; if (u > 1.6) { vis = false; continue } x += a.v[0] * u; z += a.v[2] * u; y = a.v[1] * u - 11 * u * u; rx = a.w[0] * u; rz = a.w[1] * u; air = true }
          if (a.kind === 'drop') { if (t < a.a - 0.5) continue; const u = clamp((t - a.a) / (a.b - a.a)), [tx, tz] = at(a.to ?? p.home); x = tx; z = tz; vis = t >= a.a; y = (1 - u * u) * (a.h ?? 9); rx = rz = 0; if (u >= 1) { const q = t - a.b, j = Math.exp(-q * 12) * Math.sin(q * 50) * 0.06; rx = j; rz = -j * 0.5 } air = u < 1 }
          if (a.kind === 'gone') { if (t >= a.t) vis = false }
        }
        p.g.visible = vis; if (!vis) continue
        if (!air) y += floorUp(Math.floor(x), Math.floor(z))
        p.g.position.set(x, y, z); p.g.rotation.set(rx, 0, rz); p.g.scale.setScalar(s)
      }
    },
  }
}

// ---------------------------------------------------------------- light that the glaze reflects
export function studio(renderer) {
  const s = new T.Scene(), sky = new T.Mesh(new T.SphereGeometry(50, 48, 32), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 d=normalize(p);vec3 c=mix(vec3(.95,.86,.70),vec3(.42,.66,1.),smoothstep(-.05,.75,d.y));c=mix(c,vec3(.62,.47,.26),smoothstep(.02,-.2,d.y));gl_FragColor=vec4(c*.82,1.);}' }))
  s.add(sky)
  for (const [x, y, z, w, h, k] of [[-22, 26, 18, 16, 10, 9], [24, 18, 12, 5, 22, 6], [0, 34, -14, 26, 5, 5], [-30, 10, -6, 4, 20, 5], [10, 20, 34, 14, 4, 5]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k * 0.97, k * 0.9), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  const g = new T.PMREMGenerator(renderer), t = g.fromScene(s, 0.01).texture; g.dispose(); return t
}

// The lesson's screen, standing on the wall
export function createScreen(scene, tex) {
  const mat = new T.ShaderMaterial({
    uniforms: { t: { value: tex }, rect: { value: new T.Vector4(0, 0, 1, 1) }, size: { value: new T.Vector2(8, 5) }, rad: { value: 0.0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D t;uniform vec4 rect;uniform vec2 size;uniform float rad;${CURVE}void main(){vec2 p=(v-.5)*size,q=abs(p)-size*.5+rad;float d=length(max(q,0.))-rad;if(d>0.)discard;vec2 u=vec2(v.x,1.-v.y);gl_FragColor=vec4(unCurve(texture2D(t,rect.xy+u*rect.zw).rgb),1.);}`,
  })
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), mat), edge = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0x0a1226, roughness: 0.4 })), g = new T.Group()
  edge.castShadow = true; g.add(m, edge); scene.add(g)
  return { g, set({ x, y, w, h, z, rect, rad = 0.12 }) { g.position.set(x, y, -6 + z); m.scale.set(w, h, 1); m.position.z = 0.012; edge.scale.set(w - 0.02, h - 0.02, 0.05); edge.position.z = -0.026; edge.visible = z > 0.02; mat.uniforms.rect.value.set(...rect); mat.uniforms.size.value.set(w, h); mat.uniforms.rad.value = rad } }
}
