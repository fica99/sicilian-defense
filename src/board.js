import * as THREE from 'three'
import { setup, positions, names } from './lesson.js'
import { makePiece, point, table, studio, shadowMap } from './models.js'

const gold = '#ffc35b', blue = '#72c8ff'
const highlights = {
  opening:[['c5',gold],['e4',blue]], center:[['c5',gold],['d4',gold]], capture:[['c5',gold],['d4',blue]],
  file:[['c8',gold],['c2',blue]], attack:[['f6',gold],['e4',blue]],
  najdorf:[['a6',gold],['b5',gold]], dragon:[['g6',gold],['g7',gold]],
  quiz:[['c5',gold],['e5',gold],['c6',gold]]
}
const arrows = {
  center:['c5','d4'], capture:['c5','d4'], file:['c8','c2'],
  attack:['f6','e4'], najdorf:['a6','b5'], dragon:['f8','g7']
}
const views = { opening:[-.38,.76], center:[-.09,1.04], file:[.16,.96], attack:[-.33,1.02],
  najdorf:[-.24,.97], dragon:[.58,1.04], quiz:[0,1.19] }
const clamp = (value,min,max) => Math.min(max,Math.max(min,value))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const plane = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)
function overlay(color, opacity, size, map=null) {
  const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({color,opacity,transparent:true,map,depthWrite:false}))
  mesh.scale.setScalar(size)
  return mesh
}
function arrow([from,to]) {
  const delta = point(to).sub(point(from))
  const length = delta.length() - .59
  const shape = new THREE.Shape()
  shape.moveTo(-.068,0)
  for (const [across,along] of [[.068,0],[.068,length-.34],[.21,length-.34],[0,length],[-.21,length-.34],[-.068,length-.34]]) {
    shape.lineTo(across,along)
  }
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:gold}))
  mesh.rotation.y = Math.atan2(-delta.x,-delta.z)
  mesh.position.copy(point(from)).addScaledVector(delta.normalize(),.28)
  mesh.position.y = .05
  return mesh
}
function offset(square,height) {
  const location = point(square)
  location.y = height
  return location
}

export function createBoard(stage, onPick) {
  const canvas = stage.querySelector('canvas')
  const context = canvas.getContext('webgl2', {alpha:true,antialias:true,premultipliedAlpha:true})
  const flat = document.querySelector('#flat')
  let index = 2, focus = 'opening', selected = '', flatMode = !context
  let zoom = 1, flip = false
  const cells = Array.from({length:64}, (_,number) => {
    const cell = document.createElement('button')
    const square = 'abcdefgh'[number%8] + (8-Math.floor(number/8))
    cell.dataset.square = square
    cell.onclick = () => onPick(square)
    flat.append(cell)
    return cell
  })
  function marks() {
    return highlights[focus] || (focus ? [[focus,focus==='e4'||focus==='f3'||focus==='c3' ? blue : gold]] : [])
  }
  function renderFlat() {
    stage.classList.toggle('flat',flatMode)
    flat.hidden = !flatMode
    canvas.hidden = flatMode
    if (!flatMode) return
    flat.style.transform = 'scale(' + zoom + ')'
    for (const [number,cell] of cells.entries()) {
      const square = cell.dataset.square
      const piece = setup[positions[index].indexOf(square)]
      const color = marks().find(mark=>mark[0]===square)?.[1]
      cell.style.order = flip ? 63-number : number
      cell.style.backgroundColor = selected===square ? '#9affd9' : color || ((number + Math.floor(number/8))%2 ? '#6482a6' : '#dbe3ec')
      cell.className = piece?.color || ''
      cell.setAttribute('aria-label', (piece ? names[piece.type] + ' ' : '') + square)
      cell.textContent = piece ? '♟♞♝♜♛♚'['pnbrqk'.indexOf(piece.type)] : ''
    }
  }
  if (!context) {
    document.querySelector('#view').hidden = true
    renderFlat()
    return {
      show(position,mode) { index=position; focus=mode; renderFlat() },
      select(square) { selected=square; renderFlat() },
      control(action) {
        if (action==='flip') flip=!flip
        if (action==='reset') { zoom=1; flip=false }
        adjustZoom(action)
        renderFlat()
      }
    }
  }
  function adjustZoom(action) {
    zoom = clamp(zoom * (action==='plus' ? 1.16 : action==='minus' ? 1/1.16 : 1),.65,2.4)
  }
  const renderer = new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio*1.22,2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene()
  scene.environment = studio()
  scene.environmentIntensity = .7
  scene.add(table())
  const camera = new THREE.PerspectiveCamera(35,1,.1,60)
  const key = new THREE.DirectionalLight(0xfff2dc,1.4)
  key.position.set(-5,10,4)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left:-6.6,right:6.6,top:6.6,bottom:-6.6,near:.1,far:24 })
  key.shadow.mapSize.set(2048,2048)
  key.shadow.bias = -.00028
  key.shadow.normalBias = .012
  const rim = new THREE.DirectionalLight(0x85bbff,1.45)
  rim.position.set(1,3,-5)
  scene.add(key,rim,new THREE.HemisphereLight(0xe7f3ff,0x8ca4cc,.34))
  const pieces = setup.map(makePiece)
  const shadows = pieces.map(piece => {
    const shadow = overlay(0xffffff,1,1.39*piece.userData.size,shadowMap)
    shadow.renderOrder = 2
    scene.add(piece,shadow)
    return shadow
  })
  const markers = new THREE.Group()
  scene.add(markers)
  const selectedMark = overlay('#67ffcf',.7,.99)
  selectedMark.visible = false
  scene.add(selectedMark)
  const hovered = overlay('#fffffc',.24,.99)
  hovered.visible = false
  scene.add(hovered)
  const light = new THREE.PointLight(0xffb12d,2.8,1.65)
  scene.add(light)
  const tags = stage.querySelector('#tags')
  let labels = []
  function highlight() {
    for (const item of markers.children) {
      item.material.dispose()
      if (item.geometry !== plane) item.geometry.dispose()
    }
    markers.clear()
    tags.replaceChildren()
    labels = []
    light.visible = false
    for (const [square,color] of marks()) {
      const tile = overlay(color,focus==='quiz'?.55:.91,.995)
      tile.position.copy(offset(square,.008))
      markers.add(tile)
      const edge = overlay(color===gold ? '#ffec9b' : '#d7faff',.93,1)
      edge.position.copy(offset(square,.005))
      if (focus!=='quiz') {
        tile.scale.setScalar(.93)
        tile.renderOrder=1
        markers.add(edge)
      }
      if (color===gold && !light.visible && focus!=='quiz') {
        light.position.copy(offset(square,.47))
        light.visible=true
      }
      const occupied = positions[index].includes(square)
      const tag = document.createElement('button')
      tag.textContent = square
      tag.onclick = ()=>onPick(square)
      tag.className = (color===gold ? 'gold' : 'ice') + (occupied ? ' floating' : '') + (focus==='dragon' && occupied ? ' below' : '')
      tags.append(tag)
      labels.push({tag, location:offset(square,occupied && focus!=='dragon' ? .97 : .11)})
    }
    if (arrows[focus]) markers.add(arrow(arrows[focus]))
    if (focus==='opening' || focus==='e4') {
      const trails = focus==='e4' ? [['e2','e4',blue]] : [['e2','e4',blue],['c7','c5',gold]]
      for (const [from,to,color] of trails) {
        for (let step=0;step<7;step++) {
          const dot=overlay(color,.48+step*.08,.105)
          dot.position.copy(offset(from,.018)).lerp(offset(to,.018),step*.122)
          dot.rotation.y=Math.PI/4
          markers.add(dot)
        }
      }
    }
  }

  const aim = { yaw:-.38, elevation:.76 }
  let yaw = -.57, elevation = .65, scale = .9, manual = false
  let width, height, pending, previous = 0, movedAt = 0, lastMarks = 0
  const transitions = new Map()
  const bounds = []
  for (const across of [-1,1]) for (const depth of [-1,1]) {
    bounds.push(new THREE.Vector3(across*4.3,-.43,depth*4.3),
      new THREE.Vector3(across*3.8,1.36,depth*3.8),
      new THREE.Vector3(across*1.6,1.8,depth*3.8))
  }
  function project() {
    camera.position.setFromSphericalCoords(21,Math.PI/2-elevation,yaw)
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    camera.aspect = width/height
    camera.zoom = 1
    camera.updateProjectionMatrix()
    const points = bounds.map(corner=>corner.clone().project(camera))
    const left = Math.min(...points.map(value=>value.x)), right = Math.max(...points.map(value=>value.x))
    const bottom = Math.min(...points.map(value=>value.y)), top = Math.max(...points.map(value=>value.y))
    camera.zoom = Math.min(1.93/(right-left),1.92/(top-bottom))*scale
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = camera.zoom*(right+left)/2
    camera.projectionMatrix.elements[9] = camera.zoom*(top+bottom)/2
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    for (const {tag, location} of labels) {
      const screen = location.clone().project(camera)
      tag.style.left = (screen.x+1)*50+'%'
      tag.style.top = (1-screen.y)*50+'%'
    }
  }
  function request() {
    if (!pending && !flatMode) pending = requestAnimationFrame(draw)
  }
  function draw(now) {
    pending = null
    if (flatMode || !width || !height) return
    const delta = Math.min(50,now-previous)
    previous = now
    const speed = reduced.matches ? 1 : 1-Math.exp(-delta/(manual ? 65 : 300))
    yaw += (aim.yaw-yaw)*speed
    elevation += (aim.elevation-elevation)*speed
    scale += (zoom-scale)*speed
    project()
    const fraction = reduced.matches ? 1 : clamp((now-movedAt)/630,0,1)
    const ease = fraction*fraction*(3-2*fraction)
    for (const [piece,{from,to,size}] of transitions) {
      piece.position.lerpVectors(from,to,ease)
      piece.position.y = Math.sin(fraction*Math.PI)*.45
      piece.scale.setScalar(THREE.MathUtils.lerp(size,piece.userData.square ? piece.userData.size : .001,ease))
      piece.visible = fraction<1 || !!piece.userData.square
    }
    if (transitions.size) {
      renderer.shadowMap.needsUpdate = true
      if (fraction===1) transitions.clear()
    }
    pieces.forEach((piece,number) => {
      const shadow = shadows[number]
      shadow.visible = piece.visible
      shadow.position.copy(piece.position)
      shadow.position.y=.022
      shadow.scale.setScalar(piece.scale.x*1.39)
      shadow.material.opacity=1-piece.position.y
    })
    const reveal = reduced.matches ? 1 : clamp((now-lastMarks)/500,0,1)
    tags.style.opacity = reveal
    const pointer = markers.children.find(item=>item.geometry !== plane)
    if (pointer) pointer.scale.z = reveal
    renderer.render(scene,camera)
    if (Math.abs(yaw-aim.yaw)+Math.abs(elevation-aim.elevation)+Math.abs(zoom-scale)>.0005 || transitions.size || reveal<1) request()
  }
  function show(position,mode,instant=false) {
    if (instant) transitions.clear()
    if (index!==position || instant) {
      movedAt = performance.now()
      pieces.forEach((piece,number) => {
        const square = positions[position][number]
        if (!instant && square===piece.userData.square) return
        const target = square ? point(square) : piece.position.clone()
        if (!piece.visible || instant) piece.position.copy(target)
        if (instant) {
          piece.visible = !!square
          piece.scale.setScalar(square ? piece.userData.size : .001)
        } else {
          transitions.set(piece,{from:piece.position.clone(),to:target,size:piece.scale.x})
          piece.visible = true
        }
        piece.userData.square = square
      })
      renderer.shadowMap.needsUpdate = true
    }
    index=position
    focus=mode
    if (!manual) {
      if (views[mode]) [aim.yaw,aim.elevation]=views[mode]
      if (mode==='') [aim.yaw,aim.elevation]=[-.04,1.03]
    }
    lastMarks = performance.now()
    highlight()
    renderFlat()
    request()
  }
  const ray = new THREE.Raycaster()
  const surface = new THREE.Plane(new THREE.Vector3(0,1,0),0)
  function pick(event) {
    const rect = canvas.getBoundingClientRect()
    ray.setFromCamera({x:(event.clientX-rect.left)/width*2-1,y:1-(event.clientY-rect.top)/height*2},camera)
    const hit = ray.intersectObjects(pieces.filter(piece=>piece.visible),true)[0]
    if (hit) return hit.object.parent.userData.square
    const target = ray.ray.intersectPlane(surface,new THREE.Vector3())
    if (!target || Math.abs(target.x)>=4 || Math.abs(target.z)>=4) return ''
    return 'abcdefgh'[Math.floor(target.x+4)]+(8-Math.floor(target.z+4))
  }
  function hover(square) {
    hovered.visible = !!square
    if (square) hovered.position.copy(offset(square,.028))
    canvas.style.cursor = square ? 'pointer' : 'grab'
    request()
  }
  const fingers = new Map()
  let dragged = false, distance = 0
  function span() {
    const [first,second] = fingers.values()
    return Math.max(1,Math.hypot(first.clientX-second.clientX,first.clientY-second.clientY))
  }
  canvas.onpointerdown = event => {
    canvas.setPointerCapture(event.pointerId)
    fingers.set(event.pointerId,event)
    dragged = fingers.size>1
    if (dragged) distance=span()
    hover('')
  }
  canvas.onpointermove = event => {
    const start = fingers.get(event.pointerId)
    if (!start) return hover(pick(event))
    const across=event.clientX-start.clientX, down=event.clientY-start.clientY
    if (!dragged && Math.hypot(across,down)<4) return
    fingers.set(event.pointerId,event)
    dragged=manual=true
    canvas.style.cursor='grabbing'
    if (fingers.size>1) {
      const current = span()
      zoom=clamp(zoom*current/distance,.65,2.4)
      distance=current
    } else {
      aim.yaw-=across*.009
      aim.elevation=clamp(aim.elevation+down*.007,.13,1.56)
    }
    request()
  }
  canvas.onpointerleave = ()=>hover('')
  canvas.onpointercancel = event=>fingers.delete(event.pointerId)
  canvas.onpointerup = event=>{
    fingers.delete(event.pointerId)
    if (!dragged) onPick(pick(event))
    hover('')
  }
  canvas.addEventListener('wheel',event=>{
    if (event.ctrlKey || document.documentElement.classList.contains('card')) return // in a post the wheel scrolls the feed
    event.preventDefault()
    manual=true
    zoom=clamp(zoom*Math.exp(-event.deltaY*.0014),.65,2.4)
    request()
  },{passive:false})
  canvas.onkeydown = event=>{
    const changes={ArrowLeft:[-.23,0],ArrowRight:[.23,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}
    if (!changes[event.key]) return
    event.preventDefault()
    event.stopPropagation()
    manual=true
    aim.yaw+=changes[event.key][0]
    aim.elevation=clamp(aim.elevation+changes[event.key][1],.13,1.56)
    request()
  }
  new ResizeObserver(([entry])=>{
    width=entry.contentRect.width
    height=entry.contentRect.height
    renderer.setSize(width,height,false)
    request()
  }).observe(stage)
  show(2,'opening',true)
  return {
    show,
    select(square) {
      selected=square
      selectedMark.visible=!!square
      if (square) selectedMark.position.copy(offset(square,.025))
      renderFlat()
      request()
    },
    control(action) {
      if (action==='view') {
        flatMode=!flatMode
        document.querySelector('#view').textContent = flatMode ? '3D' : '2D'
        zoom=1
      }
      if (action==='flip') {
        flip=!flip
        aim.yaw+=Math.PI
        manual=true
      }
      if (action==='reset') {
        manual=flip=false
        zoom=1
        yaw = Math.atan2(Math.sin(yaw),Math.cos(yaw))
        ;[aim.yaw,aim.elevation]=views.opening
      }
      if (action==='plus'||action==='minus') manual=true
      adjustZoom(action)
      renderFlat()
      request()
    }
  }
}
