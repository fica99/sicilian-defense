import { chapters, duration, plans, answers, frame, info } from './lesson.js'
import { createBoard } from './board.js'

const card = document.documentElement.classList.contains('card') // opened inside a post on X
const get = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const icons = {
  play:'<path d="M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1z" stroke="none" fill="currentColor"/>',
  pause:'<path stroke-width="5" d="M7 5v14m10-14v14"/>',
  next:'<path d="m9 6 6 6-6 6"/>',back:'<path d="m15 6-6 6 6 6"/>',
  full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit:'<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.5 9a2.55 2.55 0 1 1 4.4 1.8c-.9.8-1.9 1.2-1.9 2.5m0 3.4v.1"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3z M16 8.6a5 5 0 0 1 0 6.8m3-10a10 10 0 0 1 0 13.2"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5"/>',
  pawn:'<path d="M9.5 9a4 4 0 1 1 5 0L17 11H7zM10 11q0 6-4 7v2h12v-2q-4-1-4-7M5 21h14"/>',
  timer:'<circle cx="12" cy="13.5" r="8"/><path d="M10 2h4m-2 0v3m0 4v5l3 1M18 7l2-2"/>',
  orbit:'<path d="M9 7C.5 8.3-1 15 11 16m-3-3 3 3-3 3m6-3c11-1 10-8 0-9M12 3v8m0 8v2"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
  flip:'<path d="M4 9a8 8 0 0 1 14-3l2 3m0-5v5h-5m5 6a8 8 0 0 1-14 3l-2-3m0 5v-5h5"/>',
  reset:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>',
  open:'<path d="M14 4h6v6m0-6-9 9M18 14v6H4V6h6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>'
}
function icon(element, name) {
  element.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>'
}
all('[data-icon]').forEach(element=>icon(element,element.dataset.icon))
const sky=get('#sky')
for (let index=0; index<145; index++) {
  const spark=document.createElement('i')
  const size=Math.random()**4*3+.8
  Object.assign(spark.style,{left:(38+Math.random()*61)+'%',top:(Math.random()*92)+'%',width:size+'px',height:size+'px',
    opacity:Math.random()*.48+.04,color:index%3 ? '#afcfff' : '#ffcf77',filter:'blur('+size*.19+'px)'})
  sky.append(spark)
}

let time=0, chapter=0, playing=false, origin=0, request=0
let plan=null, answer=null, selection='', position=2, previousFocus='opening'
let sound=true, audio
function unlock() {
  if (!sound || !window.AudioContext) return
  audio ||= new AudioContext()
  if (audio.state==='suspended') audio.resume()
}
function click(tone=340) {
  if (!sound || !audio) return
  for (const ratio of [1,1.6,3.8]) {
    const oscillator=audio.createOscillator()
    const gain=audio.createGain()
    const start=audio.currentTime
    oscillator.frequency.setValueAtTime(tone*ratio,start)
    oscillator.frequency.exponentialRampToValueAtTime(tone*ratio*.64,start+.055)
    gain.gain.setValueAtTime(.12/ratio,start)
    gain.gain.exponentialRampToValueAtTime(.0001,start+.11)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start()
    oscillator.stop(start+.12)
  }
}
const board=createBoard(get('#stage'), pick)
const segments=chapters.map(({label},index)=>{
  const button=document.createElement('button')
  button.innerHTML='<span>0'+(index+1)+'</span> <b>'+label+'</b>'
  button.title=label
  button.onclick=()=>jump(index)
  get('nav').append(button)
  return button
})
const play=get('#play'), caption=get('#caption'), story=get('#story'), clock=get('#clock')
const quizButtons=all('#quiz button'), planButtons=all('#plans button')
let lastStory='',lastSecond=-1
function refresh() {
  const current=chapters.findLastIndex(item=>time>=item.start)
  const active=chapters[current]
  const variant=plan ?? (time>=42 ? 1 : 0)
  const solved=answer==='c5'||time>=54
  let {title,text}=active
  if (current===2 && time>=21.4) text=active.after
  if (current===4) text=plans[variant]
  if (current===5) {
    if (solved) {
      title=answer==='c5'?'Correct!':'Answer: c5'
      text=answer==='c5'?answers.c5:'After <b>e4</b>, play <strong>c5</strong> to control d4 and set up a counterattack.'
    } else if (answer) text=answers[answer] || 'Try again. Which black pawn can control d4?'
  }
  if (lastStory!==title+text) {
    get('h1').innerHTML=card ? title.replace('<br>',' ') : title
    get('#text').innerHTML=text
    get('#plans').hidden=current!==4
    get('#quiz').hidden=current!==5 || solved
    if (lastStory && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const block=chapter!==current||solved ? story : get('#text')
      block.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:390,easing:'cubic-bezier(.2,.75,.35,1)'})
    }
    lastStory=title+text
    planButtons.forEach((button,index)=>button.setAttribute('aria-pressed',String(index===variant)))
  }
  chapter=current
  const [nextPosition,mode]=frame(time,plan,answer)
  if (position!==nextPosition || previousFocus!==mode) {
    if (position!==nextPosition) click(270+(nextPosition%2)*100)
    position=nextPosition
    previousFocus=mode
    board.show(position,mode,position===0)
  }
  if (lastSecond!==Math.floor(time)) {
    lastSecond=Math.floor(time)
    clock.textContent=time===0?'56 seconds':'0:'+String(lastSecond).padStart(2,'0')+' / 0:56'
  }
  segments.forEach((button,index)=>{
    const length=(chapters[index+1]?.start ?? duration)-chapters[index].start
    const progress=Math.min(1,Math.max(0,(time-chapters[index].start)/length))
    const value=time===0 && index===0 ? '1' : String(progress)
    if (button.style.getPropertyValue('--progress')!==value) button.style.setProperty('--progress',value)
    if (chapter===index && !button.hasAttribute('aria-current')) button.setAttribute('aria-current','step')
    if (chapter!==index && button.hasAttribute('aria-current')) button.removeAttribute('aria-current')
  })
  const label=playing?'Pause':time===0?'Start Lesson':time===duration?'Replay':'Resume'
  if (caption.textContent!==label) {
    caption.textContent=label
    icon(play.firstElementChild,playing?'pause':time===duration?'reset':'play')
  }
  get('#next').hidden=chapter===5
  get('#back').hidden=chapter===0
}
function tick(now) {
  time=Math.max(.001,Math.min(duration,(now-origin)/1000))
  if (time>=duration) playing=false
  refresh()
  if (playing) request=requestAnimationFrame(tick)
}
function pause() {
  playing=false
  cancelAnimationFrame(request)
  refresh()
}
function dismiss() {
  get('#info').hidden=true
  selection=''
  board.select('')
}
function clear() {
  dismiss()
  answer=plan=null
  quizButtons.forEach(button=>button.classList.remove('wrong'))
}
function toggle() {
  if (playing) return pause()
  unlock()
  dismiss()
  if (time===duration || time===0) {
    clear()
    time=.001
    board.control('reset')
  }
  plan=null
  origin=performance.now()-time*1000
  playing=true
  tick(performance.now())
}
function jump(index) {
  if (!chapters[index]) return
  unlock()
  clear()
  time=chapters[index].start
  if (index===4 && !playing) plan=0
  if (playing) {
    time=Math.max(.001,time)
    origin=performance.now()-time*1000
  }
  refresh()
}
function pick(square) {
  if (!square || square===selection) return dismiss()
  if (chapter===5 && time<54) {
    pause()
    if (square==='c7'||square==='e7') {
      selection=square
      board.select(square)
      return
    }
    dismiss()
    answer=square
    if (square==='c5') {
      time=duration
      play.focus({preventScroll:true})
    }
    quizButtons.forEach(button=>button.classList.toggle('wrong',button.textContent===square))
    refresh()
    return
  }
  pause()
  selection=square
  board.select(square)
  const [label,body]=info(square,position)
  get('#info b').textContent=label
  get('#info p').innerHTML=body
  get('#info').hidden=false
}

play.onclick=toggle
get('#back').onclick=()=>jump(chapter-1)
get('#next').onclick=()=>jump(chapter+1)
get('#close').onclick=dismiss
quizButtons.forEach(button=>button.onclick=()=>pick(button.textContent))
planButtons.forEach((button,index)=>button.onclick=()=>{
  pause()
  dismiss()
  plan=index
  time=index ? 42 : 35
  refresh()
})
all('.tools button').forEach(button=>button.onclick=()=>{
  dismiss()
  board.control(button.id)
})
get('#audio').onclick=event=>{
  sound=!sound
  unlock()
  event.currentTarget.setAttribute('aria-pressed',String(sound))
  icon(event.currentTarget,sound?'sound':'mute')
  click()
}
const full=get('#full')
full.hidden=!card && !document.fullscreenEnabled
full.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
if (card) { // inside a post on X: this button opens the whole page, and the lesson starts once the post is on screen
  icon(full,'open')
  full.title='Open full page'
  full.setAttribute('aria-label',full.title)
  full.onclick=()=>window.open(location.origin+location.pathname,'_blank','noopener')
  const watch=new IntersectionObserver(([entry])=>{
    if (!entry.isIntersecting) return
    watch.disconnect()
    setTimeout(()=>{ if (time===0 && !playing) toggle() },900)
  },{threshold:.6})
  watch.observe(get('#stage'))
}
document.onfullscreenchange=()=>{
  const active=!!document.fullscreenElement
  icon(full,active?'exit':'full')
  full.title=active?'Exit fullscreen':'Enter fullscreen'
  full.setAttribute('aria-label',full.title)
}
get('#help').onclick=()=>{
  pause()
  get('dialog').showModal()
}
get('#closeHelp').onclick=()=>get('dialog').close()
document.onvisibilitychange=()=>{ if (document.hidden) pause() }
document.onkeydown=event=>{
  if (get('dialog').open || event.ctrlKey || event.altKey || event.metaKey) return
  if (event.code==='Space' && !event.target.closest('button,a')) {
    event.preventDefault()
    toggle()
  }
  if (event.key==='ArrowRight') jump(chapter+1)
  if (event.key==='ArrowLeft') jump(chapter-1)
  if (event.key==='Escape') dismiss()
}
refresh()
