import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const gold = new THREE.MeshStandardMaterial({ color: 0xfac273, metalness: .82, roughness: .22 })
const ivory = new THREE.MeshStandardMaterial({ color: 0xfff1d9, roughness: .26, metalness: .085 })
const ebony = new THREE.MeshStandardMaterial({ color: 0x141928, roughness: .225, metalness: .33 })
const border = new THREE.MeshStandardMaterial({ color: 0x121b30, roughness: .25, metalness: .45 })
const light = new THREE.MeshStandardMaterial({ color: 0x9db1ce, roughness: .5, metalness: .15 })
const dark = new THREE.MeshStandardMaterial({ color: 0x223352, roughness: .46, metalness: .23 })

export function studio() {
  const width = 512, height = 256
  const data = new Float32Array(width * height * 4)
  const banks = [
    [.12,.37,.032,.115,4,5,8], [.37,.26,.08,.11,5,4.5,4],
    [.68,.31,.022,.14,3.5,4.5,8], [.84,.45,.012,.17,5,4,3],
    [.58,.68,.18,.04,.52,.58,.75], [.93,.15,.2,.05,1,1.2,2]
  ]
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const start = (row * width + col) * 4
      for (const [azimuth, polar, spread, size, red, green, blue] of banks) {
        const power = Math.exp(-(((col / width - azimuth) / spread) ** 6 + ((1 - row / height - polar) / size) ** 6))
        data[start] += red * power
        data[start + 1] += green * power
        data[start + 2] += blue * power
      }
      data[start + 3] = 1
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.needsUpdate = true
  return texture
}

export function point(square) {
  return new THREE.Vector3(square.charCodeAt(0) - 100.5, 0, 4.5 - Number(square[1]))
}

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d'))
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
export const shadowMap = canvasTexture(128, context => {
  const gradient = context.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0, '#03051aff')
  gradient.addColorStop(.43, '#020512dd')
  gradient.addColorStop(.65, '#04091c63')
  gradient.addColorStop(1, '#060a1a00')
  context.fillStyle = gradient
  context.fillRect(0,0,128,128)
})

export function table() {
  const group = new THREE.Group()
  const layer = (width, depth, top, bevel, material) => {
    const geometry = new RoundedBoxGeometry(width, depth, width, 3, bevel)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = top - depth / 2
    group.add(mesh)
    return mesh
  }
  layer(8.5,.14,-.337,.055,border)
  layer(8.56,.048,-.303,.013,gold)
  layer(8.59,.24,-.07,.045,border)
  layer(8.565,.036,-.056,.012,gold)
  layer(8.53,.08,-.006,.026,border)
  layer(8.055,.018,-.004,.007,gold)
  const tile = new RoundedBoxGeometry(.997,.055,.997,1,.009)
  for (let file = 0; file < 8; file++) {
    for (let row = 0; row < 8; row++) {
      const mesh = new THREE.Mesh(tile, (file + row) % 2 ? dark : light)
      mesh.receiveShadow = true
      mesh.position.set(file - 3.5, -.0275, row - 3.5)
      group.add(mesh)
    }
  }
  const map = canvasTexture(2048, context => {
    context.fillStyle = '#fbd599'
    context.font = 'bold 42px Georgia'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.translate(1024,1024)
    for (let side = 0; side < 2; side++) {
      for (let index = 0; index < 8; index++) {
        const offset = (index - 3.5) * 2048 / 8.53
        context.fillText('abcdefgh'[side ? 7 - index : index], offset, 994)
        context.fillText(side ? index + 1 : 8 - index, -995, offset)
      }
      context.rotate(Math.PI)
    }
  })
  const notation = new THREE.Mesh(new THREE.PlaneGeometry(8.53,8.53), new THREE.MeshBasicMaterial({ map, transparent:true }))
  notation.rotation.x = -Math.PI / 2
  notation.position.y = -.003
  group.add(notation)
  return group
}

function turn(profile) {
  return new THREE.LatheGeometry(profile.map(([radius, height]) => new THREE.Vector2(radius, height)), 48)
}
function sphere(radius, height) {
  return new THREE.SphereGeometry(radius,32,20).translate(0,height,0)
}
function horse(body, trim) {
  const shape = new THREE.Shape()
  shape.moveTo(-.26,.37)
  shape.bezierCurveTo(-.33,.73,-.21,1,.07,1.12)
  shape.lineTo(.06,1.23)
  shape.lineTo(.19,1.12)
  shape.lineTo(.23,1)
  shape.lineTo(.42,.83)
  shape.lineTo(.36,.7)
  shape.lineTo(.26,.71)
  shape.lineTo(.13,.79)
  shape.lineTo(.04,.78)
  shape.bezierCurveTo(.08,.61,.26,.53,.26,.37)
  shape.closePath()
  body.push(new THREE.ExtrudeGeometry(shape, { depth:.17, bevelThickness:.065, bevelSize:.042, bevelSegments:4 }).translate(0,0,-.085))
  for (let side of [-1,1]) {
    body.push(new THREE.SphereGeometry(.2,24,16).scale(.86,1.6,.55).translate(-.06,.68,side*.075))
    trim.push(sphere(.026, 1.015).translate(.15,0,side*.154))
  }
  for (let index = 0; index < 7; index++) {
    const angle = index * .22
    body.push(new THREE.BoxGeometry(.105,.075,.235).rotateZ(-angle).translate(.135 - .46 * Math.cos(angle),.58 + .545 * Math.sin(angle),0))
  }
}
const models = new Map()
function createModel(type) {
  const body = [turn([[0,0],[.335,0],[.363,.015],[.378,.044],[.378,.08],[.366,.093],[.36,.114],[.367,.125],[.359,.15],[.34,.177],[.30,.19],[.285,.211],[.286,.234],[.301,.25],[.298,.27],[.268,.285],[0,.285]])]
  const trim = [turn([[.363,.083],[.38,.09],[.38,.115],[.36,.12]])]
  const neck = { p:.52, k:1.04, q:.98, b:.81, r:.76, n:.36 }[type]
  const radius = type === 'r' ? .235 : .133
  body.push(turn([[.268,.28],[.24,.296],[.215,.32],[radius+.032,.33+(neck-.33)*.3],[radius,.33+(neck-.33)*.7],[radius,neck-.04],[radius+.027,neck],[.237,neck+.018],[.249,neck+.044],[.24,neck+.066],[.16,neck+.075],[.17,neck+.122],[0,neck+.123]]))
  trim.push(turn([[.167,neck+.077],[.193,neck+.08],[.193,neck+.107],[.17,neck+.11]]))
  if (type === 'p') body.push(sphere(.217,.815))
  if (type === 'b') {
    body.push(turn([[.14,.91],[.20,.98],[.216,1.05],[.198,1.12],[.145,1.205],[.046,1.315],[0,1.32]]))
    body.push(sphere(.061,1.328))
    trim.push(new THREE.TorusGeometry(.193,.012,8,40).rotateX(1.13).translate(0,1.114,0))
  }
  if (type === 'r') {
    body.push(turn([[.227,.80],[.30,.85],[.309,.88],[.309,.966],[.203,.966],[.203,.92],[0,.92]]))
    for (let index=0;index<6;index++) {
      body.push(new THREE.CylinderGeometry(.309,.309,.137,8,1,true,index*Math.PI/3,.65).translate(0,1.016,0))
      const block = new THREE.RingGeometry(.195,.309,8,1,index*Math.PI/3,.65)
      body.push(block.rotateX(-Math.PI/2).rotateY(Math.PI/2).translate(0,1.084,0))
      body.push(new THREE.CylinderGeometry(.195,.195,.137,8,1,true,index*Math.PI/3,.65).translate(0,1.016,0))
      for (const angle of [index*Math.PI/3,index*Math.PI/3+.65]) {
        body.push(new THREE.BoxGeometry(.012,.137,.113).translate(0,1.016,.252).rotateY(angle))
      }
    }
  }
  if (type === 'n') horse(body,trim)
  if (type === 'q' || type === 'k') {
    const base = neck+.11
    body.push(turn([[.13,0],[.155,.04],[.172,.09],[.213,.157],[.27,.22],[.27,.265],[0,.265]]).translate(0,base,0))
    trim.push(turn([[.255,.219],[.28,.222],[.28,.246],[.263,.25]]).translate(0,base,0))
    if (type === 'q') {
      body.push(sphere(.145,base+.25))
      for (let index=0;index<9;index++) {
        const angle = index*Math.PI*2/9
        trim.push(sphere(.042,base+.293).translate(.24*Math.sin(angle),0,.24*Math.cos(angle)))
      }
      trim.push(sphere(.061,base+.415))
    } else {
      body.push(sphere(.099,base+.27))
      body.push(new RoundedBoxGeometry(.081,.319,.08,2,.012).translate(0,base+.457,0),
        new RoundedBoxGeometry(.265,.078,.081,2,.012).translate(0,base+.496,0))
    }
  }
  const combine = parts => mergeGeometries(parts.map(part => part.index ? part.toNonIndexed() : part))
  return [combine(body), combine(trim)]
}

export function makePiece({ type, color, square }) {
  if (!models.has(type)) models.set(type,createModel(type))
  const [body, trim] = models.get(type)
  const piece = new THREE.Group()
  const main = new THREE.Mesh(body, color === 'w' ? ivory : ebony)
  main.castShadow = main.receiveShadow = true
  piece.add(main, new THREE.Mesh(trim,gold))
  const size = type === 'p' ? .84 : type === 'k' || type === 'q' ? 1 : .94
  piece.scale.setScalar(size)
  if (type === 'n') piece.rotation.y = square[0] === 'b' ? .35 : Math.PI - .35
  piece.position.copy(point(square))
  piece.userData = { size, square }
  return piece
}
