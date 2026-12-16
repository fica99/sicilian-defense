// Film camera. A frame is the average of many pictures taken while a virtual shutter is open,
// so motion blur, focus, soft sun shadows and sky shading are real.
import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const fr = x => x - Math.floor(x)
// highlights roll off softly; KNEE and unCurve let a screenshot come out with its own colours
export const CURVE = 'vec3 curve(vec3 c){vec3 h=.72+.28*(1.-exp(-(c-.72)/.28));return mix(c,h,step(.72,c));}vec3 unCurve(vec3 c){vec3 h=.72-.28*log(max(1.-(min(c,.985)-.72)/.28,1e-3));return mix(c,h,step(.72,c));}'

export function createEngine({ renderer, scene, camera, W, H }) {
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = W / H; renderer.toneMapping = T.NoToneMapping
  const pic = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 0 }), acc = new T.WebGLRenderTarget(W, H, { type: T.FloatType, depthBuffer: false })
  const sun = new T.DirectionalLight(0xfff0d6, 2.7), dome = new T.DirectionalLight(0xd9e8ff, 1.5)
  for (const [l, n] of [[sun, 3072], [dome, 1536]]) { l.castShadow = true; l.shadow.mapSize.set(n, n); scene.add(l, l.target) }
  const add = new FullScreenQuad(new T.ShaderMaterial({
    uniforms: { t: { value: pic.texture }, w: { value: 1 } }, vertexShader: VS,
    fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float w;void main(){vec3 c=texture2D(t,v).rgb;c=clamp(c,0.,6.);if(!(c.r+c.g+c.b>=0.))c=vec3(0.);gl_FragColor=vec4(c*w,1.);}',
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false,
  }))
  const ink = document.createElement('canvas'); ink.width = W; ink.height = H
  const inkT = new T.CanvasTexture(ink); inkT.generateMipmaps = false; inkT.minFilter = T.LinearFilter; inkT.premultiplyAlpha = true; inkT.colorSpace = T.NoColorSpace
  const last = new FullScreenQuad(new T.ShaderMaterial({
    uniforms: { t: { value: acc.texture }, ink: { value: inkT }, seed: { value: 0 }, ca: { value: 0 }, vig: { value: 1 }, flash: { value: 0 } }, vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 v;uniform sampler2D t,ink;uniform float seed,ca,vig,flash;${CURVE}
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec2 q=v-.5;float r=dot(q,q);vec2 d=q*r*ca;
        vec3 c=vec3(texture2D(t,v+d).r,texture2D(t,v).g,texture2D(t,v-d).b);c*=1.-r*.22*vig;c=curve(c*(1.+flash));
        c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(h(gl_FragCoord.xy+seed*vec2(37.,17.))-.5)*.014;
        vec4 k=texture2D(ink,v);gl_FragColor=vec4(c*(1.-k.a)+k.rgb,1.);}`,
  }))
  const Rt = new T.Vector3(), Up = new T.Vector3(), Fw = new T.Vector3(), F = new T.Vector3(), P = new T.Vector3(), L = new T.Vector3()
  const box = (l, r, far) => { const c = l.shadow.camera; if (Math.abs(c.right - r) > r * 0.01) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 0.1; c.far = far; c.updateProjectionMatrix(); l.shadow.bias = -0.0002; l.shadow.normalBias = 0.0035 * r } }
  // s: pos, look, fov, roll, focus, ap, centre, radius, sun (direction), sunI, domeI
  const sample = (s, i, n, f) => {
    camera.fov = s.fov; camera.position.copy(s.pos); camera.up.set(0, 1, 0); if (Math.abs(s.pos.x - s.look.x) + Math.abs(s.pos.z - s.look.z) < 1e-3) camera.up.set(0, 0, -1)
    camera.lookAt(s.look); if (s.roll) camera.rotateZ(s.roll); camera.updateMatrixWorld()
    Rt.setFromMatrixColumn(camera.matrixWorld, 0); Up.setFromMatrixColumn(camera.matrixWorld, 1); Fw.setFromMatrixColumn(camera.matrixWorld, 2).negate()
    const k = i + f * 7.31, r = Math.sqrt(fr(0.5 + k * 0.7548776662)), a = fr(0.5 + k * 0.569840291) * Math.PI * 2
    if (s.ap > 0 && n > 1) { F.copy(camera.position).addScaledVector(Fw, s.focus); camera.position.addScaledVector(Rt, Math.cos(a) * r * s.ap).addScaledVector(Up, Math.sin(a) * r * s.ap); camera.up.copy(Up); camera.lookAt(F) }
    camera.near = Math.max(0.05, s.near ?? s.focus * 0.02); camera.far = 260
    camera.setViewOffset(W, H, n > 1 ? fr(0.5 + k * 0.8191725134) - 0.5 : 0, n > 1 ? fr(0.5 + k * 0.6710436067) - 0.5 : 0, W, H); camera.updateMatrixWorld()
    const q = n > 1 ? Math.sqrt(fr(k * 0.618034)) * 0.022 : 0, b = fr(k * 0.754877) * Math.PI * 2, R = s.radius
    L.copy(s.sun).normalize(); P.set(-L.z, 0, L.x).normalize(); sun.target.position.copy(s.centre)
    sun.position.copy(s.centre).addScaledVector(L, R * 2.4).addScaledVector(P, Math.cos(b) * q * R * 2.4); sun.position.y += Math.sin(b) * q * R * 2.4; sun.intensity = s.sunI; box(sun, R, R * 6)
    const u1 = fr(0.5 + k * 0.7548776662 + 0.37), u2 = fr(0.5 + k * 0.569840291 + 0.11), ct = Math.sqrt(0.06 + 0.94 * u1), st = Math.sqrt(1 - ct * ct)
    P.set(Math.cos(u2 * 6.28318) * st, ct, Math.sin(u2 * 6.28318) * st * 0.7 + s.front * 0.55).normalize(); dome.target.position.copy(s.centre); dome.position.copy(s.centre).addScaledVector(P, R * 2.4); dome.intensity = s.domeI; box(dome, R, R * 6)
    renderer.setRenderTarget(pic); renderer.clear(); renderer.render(scene, camera)
    add.material.uniforms.w.value = 1 / n; renderer.autoClear = false; renderer.setRenderTarget(acc); add.render(renderer); renderer.autoClear = true
  }
  const gl = renderer.getContext(), buf = new Uint8Array(W * H * 4), clear = new T.Color()
  return {
    ink, sample,
    begin() { renderer.getClearColor(clear); renderer.setRenderTarget(acc); renderer.setClearColor(0, 0); renderer.clear(); renderer.setClearColor(clear, 1) },
    finish(s, f) { inkT.needsUpdate = true; const u = last.material.uniforms; u.seed.value = f % 97; u.ca.value = s.ca || 0; u.vig.value = s.vig ?? 1; u.flash.value = s.flash || 0; renderer.setRenderTarget(null); last.render(renderer) },
    pixels() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); return buf },
  }
}
