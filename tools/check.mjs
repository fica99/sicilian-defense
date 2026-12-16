import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { AxeBuilder } from '@axe-core/playwright'
import { duration, frame, positions, setup } from '../src/lesson.js'

assert.ok(duration<=60)
const html=await readFile('dist/index.html','utf8')
assert.match(html, /<html lang="en">/)
assert.doesNotMatch(html, /\p{Script=Cyrillic}/u)
for (const squares of positions) {
  const occupied=squares.filter(Boolean)
  assert.equal(occupied.length,new Set(occupied).size)
}
assert.deepEqual(frame(5),[2,'opening'])
assert.deepEqual(frame(25),[14,'file'])
assert.equal(setup[positions[14].indexOf('c8')].type,'r') // the arrow on the c-file starts from a rook
for (const rank of [3,4,5,6,7]) assert.ok(!positions[14].includes('c'+rank))
assert.equal(positions[7].filter(Boolean).length,30)
assert.ok(positions[10].includes('a6'))
assert.ok(positions[11].includes('g6'))

const browser=await chromium.launch({channel:'chrome'})
const errors=[]
const url=pathToFileURL('dist/index.html').href
async function load(width, height, fallback=false) {
  const context=await browser.newContext({viewport:{width,height}})
  const page=await context.newPage()
  page.on('pageerror', error=>errors.push(error.message))
  page.on('request', request=>{
    if (!/^(file|data|blob):/.test(request.url())) errors.push(request.url())
  })
  if (fallback) await page.addInitScript(()=>{
    const context=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...options) {
      return type==='webgl2' ? null : context.call(this,type,...options)
    }
  })
  await page.goto(url)
  await page.evaluate(()=>document.fonts.ready)
  return page
}
async function audit(page) {
  const {violations}=await new AxeBuilder({page}).analyze()
  assert.deepEqual(violations.map(item=>[item.id,item.nodes[0].failureSummary,item.nodes[0].target]),[])
}
async function layout(page) {
  const bounds=await page.evaluate(()=>({
    overflow:document.documentElement.scrollWidth-innerWidth,
    bottom:document.querySelector('.transport').getBoundingClientRect().bottom-innerHeight,
    right:document.querySelector('h1').getBoundingClientRect().right-innerWidth
  }))
  assert.ok(Math.max(...Object.values(bounds))<=1,JSON.stringify([page.viewportSize(),bounds]))
}
try {
  const page=await load(1366,768)
  assert.ok(await page.isVisible('canvas'))
  await page.waitForTimeout(900)
  await audit(page)
  await page.click('#tags .gold')
  assert.match(await page.innerText('#info'),/Pawn c5/)
  await page.keyboard.press('Escape')
  await page.click('#help')
  assert.ok(await page.isVisible('dialog'))
  await page.click('#closeHelp')
  assert.ok(!await page.isVisible('dialog'))
  await page.click('#audio')
  assert.equal(await page.getAttribute('#audio','aria-pressed'),'false')
  await page.click('#plus')
  await page.click('#flip')
  await page.click('#reset')
  await page.click('#next')
  await page.click('#play')
  await page.waitForTimeout(150)
  await page.click('#play')
  assert.equal(await page.innerText('#caption'),'Resume')
  await page.locator('nav button').nth(4).click()
  await page.locator('#plans button').last().click()
  assert.match(await page.innerText('#text'),/Dragon/)
  await page.locator('#plans button').first().click()
  assert.match(await page.innerText('#text'),/Najdorf/)
  await page.click('#next')
  await page.locator('#quiz button').last().click()
  assert.match(await page.innerText('#text'),/Caro-Kann/)
  await page.locator('#tags button').filter({hasText:'c5'}).click()
  assert.match(await page.innerText('h1'),/Correct/)
  await page.click('#view')
  await page.locator('[data-square=c5]').click()
  assert.match(await page.innerText('#info'),/Pawn c5/)
  await page.click('#close')
  await audit(page)
  console.log('3D, 2D, controls, quiz and accessibility OK')
  const mobile=await load(390,844,true)
  assert.ok(await mobile.isVisible('#flat'))
  for (const [width,height] of [[320,568],[375,667],[390,844],[667,375],[844,390],[768,1024],[820,1180],[1024,768],[1280,720],[1440,900]]) {
    await mobile.setViewportSize({width,height})
    for (let chapter=0; chapter<6; chapter++) {
      await mobile.locator('nav button').nth(chapter).evaluate(button=>button.click())
      await layout(mobile)
    }
  }
  await mobile.setViewportSize({width:390,height:844})
  await mobile.click('[data-square=c5]')
  assert.match(await mobile.innerText('h1'),/Correct/)
  console.log('Responsive layouts and WebGL fallback OK')
  // X opens the page in a square sandboxed frame without forms
  const frameUrl='http://sicilian.test/?play', rules='allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'
  for (const size of [270,320,350,516,598]) {
    const context=await browser.newContext({viewport:{width:size,height:size}}), post=await context.newPage()
    post.on('pageerror', error=>errors.push(error.message))
    await context.route('**/*', route=>route.fulfill({contentType:'text/html', body:route.request().url()===frameUrl ? html
      : `<!doctype html><html lang="en"><title>Post</title><main aria-label="Post"><h1 hidden>Post</h1><iframe title="Lesson" src="${frameUrl}" sandbox="${rules}" style="width:100vw;height:100vh;border:0;position:fixed;inset:0"></iframe></main>`}))
    await post.goto('http://post.test/')
    const card=post.frameLocator('iframe')
    await card.locator('#caption').filter({hasText:'Pause'}).waitFor({timeout:8000}) // starts by itself
    await card.locator('#play').click()
    for (let chapter=0; chapter<6; chapter++) {
      await card.locator('nav button').nth(chapter).click()
      const gaps=await card.locator('html').evaluate(root=>{
        const inside=[...root.querySelectorAll('h1,#text,#play,#view,#audio,#full,nav,#quiz button')].filter(item=>item.offsetParent)
          .map(item=>item.getBoundingClientRect())
        return [root.scrollWidth-innerWidth, root.scrollHeight-innerHeight, ...inside.flatMap(box=>[-box.left,-box.top,box.right-innerWidth,box.bottom-innerHeight])]
      })
      assert.ok(Math.max(...gaps)<=1,JSON.stringify([size,chapter,gaps]))
    }
    await card.locator('#quiz button').filter({hasText:'c5'}).click()
    await card.locator('h1').filter({hasText:'Correct'}).waitFor()
    if (size===516) await audit(post)
    await context.close()
  }
  console.log('Card inside a post on X OK')
  await page.click('#view')
  const start=Date.now()
  await page.click('#play')
  for (const text of ['Fight for','Open','Don’t Lose','Two Plans','Your Move','Answer: c5']) {
    await page.locator('h1').filter({hasText:text}).waitFor({timeout:17000})
    await layout(page)
  }
  await page.waitForFunction(()=>document.querySelector('#caption').textContent==='Replay')
  const elapsed=(Date.now()-start)/1000
  assert.ok(elapsed>=55 && elapsed<60, 'Elapsed: '+elapsed)
  assert.deepEqual(errors,[])
  console.log('Autoplay: '+elapsed+' s, no external requests or JS errors')
} finally {
  await browser.close()
}
