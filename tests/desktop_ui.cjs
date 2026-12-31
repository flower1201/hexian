// Run after build.py. All requests are intercepted in an isolated browser.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'})
 try{
  const p=await browser.newPage({viewport:{width:1220,height:850}})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  await p.addInitScript(()=>localStorage.setItem('hexian.ollama.welcome','1'))
  let offline=true,first=true,fail=true,releaseReply,askCount=0
  const logs=Array.from({length:40},(_,i)=>({i:1,text:'Message '+i,time:'09:30'}))
  await p.route('**/*',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:fs.readFileSync('index.html')})
   if(path==='/signin'){
    if(offline){offline=false;return route.abort()}
    const d=req.postDataJSON()
    if(d.op==='status')return route.fulfill({json:{new:first}})
    first=false
    return route.fulfill({json:{token:'test-only'}})
   }
   if(path==='/ask'){
    askCount++
    await new Promise(resolve=>{releaseReply=resolve})
    return route.fulfill({json:{text:'late answer'}})
   }
   if(path==='/rooms'&&fail){fail=false;return route.abort()}
   const data={'/rooms':[{title:'Alpha',ids:[1,809],log:logs},{title:'Beta',ids:[],log:[]}],
    '/web':{ids:[]},'/providers':{items:[]},'/roles':{roles:[]},'/ollama':{rows:[{id:1,installed:true,chat:true}]}}
   return route.fulfill({json:data[path]||{}})
  })
  const el=x=>p.locator(x)
  await p.goto('http://127.0.0.1:18906/')
  await el('.hx-start').waitFor({state:'attached'})
  await el('.hx-start').waitFor({state:'detached'})
  await p.getByText('重新连接',{exact:true}).click()
  await p.getByText('创建本地账号',{exact:true}).waitFor()
  const fields=el('.st-login input')
  for(const [i,v] of ['sample','temporary','temporary'].entries())await fields.nth(i).fill(v)
  await el('.st-login button').click()
  await el('.st-login .error').waitFor()
  assert.equal(await fields.nth(2).isVisible(),false)
  await fields.nth(1).fill('temporary')
  await el('.st-login button').click()
  await el('#conv-list li').first().waitFor()
  await p.waitForTimeout(350)
  await el('#scroller').evaluate(s=>s.scrollTop=128)
  await p.waitForTimeout(80)
  await p.evaluate(()=>appendTo(r,1,'Incoming'))
  assert.equal(await el('#scroller').evaluate(s=>s.scrollTop),128)
  await p.evaluate(()=>{r.ids=[1,2,809];draw()})
  await el('#default-target').selectOption('relay')
  await el('#input').fill('check stop')
  const requested=p.waitForRequest(req=>req.url().endsWith('/ask'))
  await el('#btn-send').click()
  await requested
  await el('#btn-send.stopping').click()
  releaseReply()
  await el('#btn-send.stopping').waitFor({state:'detached'})
  assert.equal(askCount,1)
  assert.doesNotMatch(await el('#messages').innerText(),/late answer/)
  await p.getByRole('button',{name:'Task',exact:true}).click()
  await el('#input').fill('@所有人 test')
  assert.deepEqual(await p.evaluate(()=>taskMembers()),[1,2])
  for(const width of [390,650,800,1220]){
   await p.setViewportSize({width,height:620})
   const send=await el('#btn-send').boundingBox()
   assert.ok(send&&send.x>=0&&send.x+send.width<=width+1&&send.y+send.height<=621,JSON.stringify({width,send}))
  }
  await el('#conv-list li').nth(1).press('Enter')
  await el('.hx-add').click()
  await el('#dlg-room').waitFor()
  await p.keyboard.press('Escape')
  await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'})
  await p.reload()
  await el('.st-login').waitFor()
  assert.equal(await el('.hx-start').count(),0)
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()),'#111b21')
  for(const width of [390,800,1220]){
   await p.setViewportSize({width,height:620})
   const box=await el('.st-login form').boundingBox()
   assert.ok(box.x>=0&&box.x+box.width<=width+1)
  }
  assert.deepEqual(errors,[])
  console.log('Startup, reduced motion, sign-in recovery, scroll, mixed H3, empty rooms and narrow windows OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
