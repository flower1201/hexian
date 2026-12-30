const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const send=require('../webbridge.cjs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
  const page=await b.newPage()
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}))
  for(const n of [6,7]){
   const origin=n===6?'https://gemini.google.com':'https://chatgpt.com'
   await page.goto(origin)
   await page.setContent('<button data-testid="profile-button" aria-label="Google Account">account</button><button data-testid="model-switcher-dropdown-button" onclick="menu.hidden=!menu.hidden">Default</button><div id="menu" hidden><button role="option" onclick="this.setAttribute(\'aria-selected\',\'true\');menu.hidden=true">Test model</button></div><textarea></textarea><div class="answer">old</div>')
   await page.evaluate(()=>{
    onkeydown=e=>{
     if(e.key==='Escape')menu.hidden=true
     if(e.key==='Enter'){
      for(const text of ['same prompt','same prompt','new answer']){
       const el=document.createElement('div')
       el.className=text==='new answer'?'answer':'prompt'
       el.textContent=text
       document.body.appendChild(el)
      }
     }
    }
   })
   assert.equal(await send.signedIn(page,n),true)
   assert.deepEqual(await send.menu(page,'model'),['Test model'])
   await assert.rejects(send(page,origin,'.answer','same prompt',{model:'Unknown'}),/停止发送/)
   assert.equal(await page.locator('textarea').inputValue(),'')
   assert.equal(await send(page,origin,'.answer','same prompt',{model:'Test model'}),'new answer')
  }
  console.log('Simulated web login, discovery, fail-closed selection and repeated prompts OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
