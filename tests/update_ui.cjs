// Test the built HTML under an isolated Edge profile with no real release downloads.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
  const p=await b.newPage({viewport:{width:1100,height:760}})
  p.setDefaultTimeout(7000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>localStorage.setItem('hexian.ollama.welcome','1'))
  let installs=0,checks=0,polls=0
  let state={phase:'idle',boot:'first',current:'0.5.1',installable:true}
  await p.route('**/*',async route=>{
   const r=route.request(),path=new URL(r.url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:fs.readFileSync('index.html')})
   const req=r.method()==='POST'?r.postDataJSON():{}
   if(path==='/updates'){
    if(req.op==='check'){
     checks++
     if(state.boot==='first')Object.assign(state,{phase:'available',latest:'0.6.0'})
    }else if(req.op==='install'){
     assert.equal(req.version,'0.6.0')
     assert.equal(r.headers()['x-session'],'demo-token')
     installs++
     Object.assign(state,{phase:'downloading',percent:42})
    }else if(installs){
     polls++
     if(polls===1)state.phase='backup'
     if(polls===2)state.phase='installing'
     if(polls===3)return route.abort()
     if(polls>=4)state={phase:'current',boot:'new',current:'0.6.0',installable:true}
    }
    return route.fulfill({json:state})
   }
   const answers={'/signin':req.op==='status'?{new:false}:{token:'demo-token'},'/rooms':[],
    '/web':{ids:[]},'/providers':{items:[]},'/roles':{roles:[]},'/ollama':{rows:[]}}
   return route.fulfill({json:answers[path]||{state:'missing'}})
  })
  const el=q=>p.locator(q)
  await p.goto('http://127.0.0.1:18907/')
  await el('.st-login input').nth(0).fill('demo')
  await el('.st-login input').nth(1).fill('sample-only')
  await el('.st-login button').click()
  await el('.hx-update').waitFor()
  assert.equal(checks,1)
  assert.equal(installs,0)
  await el('.hx-start').waitFor({state:'detached'})
  if(process.argv[2])await el('.hx-update').screenshot({path:process.argv[2]})
  await p.getByText('稍后',{exact:true}).click()
  assert.equal(installs,0)
  await el('#input').fill('draft')
  await el('.wx-rail .wx-face').click()
  await p.getByText(/检查更新 · v/).click()
  const update=p.getByText('一键更新',{exact:true})
  await update.click()
  await p.getByText(/保存或清空各会话草稿/).waitFor()
  assert.equal(installs,0)
  await p.getByText('稍后',{exact:true}).click()
  await el('#done').click()
  await el('#input').fill('')
  await el('.wx-rail .wx-face').click()
  await p.getByText(/检查更新 · v/).click()
  await update.click()
  await p.getByText(/42%/).waitFor()
  await p.getByText(/正在备份本机数据/).waitFor()
  await p.getByText(/重启期间/).waitFor()
  await el('.st-login').waitFor()
  assert.equal(installs,1)
  assert.deepEqual(errors,[])
  console.log('Startup check, defer, settings, draft protection, progress and reconnect OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
