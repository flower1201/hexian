const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const gem=require('../gemini_web.cjs'),gpt=require('../chatgpt_web.cjs')
;(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'})
 try{
  const page=await browser.newPage()
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<main></main>'}))
  await page.goto('https://gemini.google.com/app')
  const selections=['Chat:Auto']
  for(const family of ['Carbon','Helium','Neon']){
   selections.push('Work:'+family)
   for(const depth of ['Low','Medium','High'])selections.push('Chat:'+family+':'+depth)
  }
  for(const option of selections){
   const [mode,model,level='']=option.split(':')
   await page.setContent('<button aria-pressed="true">'+mode+'</button><button aria-label="Open mode picker '+model+' '+level+'">options</button>')
   const verified=await gem.configure(page,option)
   assert.ok(await verified())
  }
  assert.throws(()=>gem.selection('Work:Auto'))
  assert.throws(()=>gem.selection('Chat:Carbon:Ultra'))
  await page.goto('https://chatgpt.com/')
  await page.setContent('<button data-testid="profile-button">account</button><div id="prompt-textarea" contenteditable="true"> </div><button data-testid="model-switcher-dropdown-button" onclick="document.querySelector(\'section\').hidden=false">Models</button><section hidden><div role="menuitemradio" aria-checked="true">Thinking</div></section>')
  assert.equal(await gpt.signedIn(page),true)
  assert.deepEqual(await gpt.menu(page),['Thinking'])
  await assert.rejects(gpt.menu(page,'Pro'),/未提供/)
  await page.setContent('<div id="challenge-stage">Waiting</div>')
  await assert.rejects(gpt.ready(page,{status:403,timeout:100}),/人工验证/)
  await page.setContent('<main>Forbidden</main>')
  await assert.rejects(gpt.ready(page,{status:403,timeout:100}),/403/)
  await page.setContent('<main>Loading</main><script>setTimeout(()=>document.body.innerHTML=\'<button data-testid="profile-button">Me</button><textarea id="prompt-textarea"></textarea>\',550)</script>')
  await gpt.ready(page,{status:403,timeout:3000})
  await page.setContent('<button>Log in</button><main><form><textarea></textarea></form></main>')
  assert.equal(await gpt.signedIn(page),false)
  await page.setContent('<button data-testid="profile-button">Me</button><main><form><textarea>draft</textarea></form></main>')
  assert.equal(await gpt.signedIn(page),true)
  await assert.rejects(gpt.send(page,'test'),/空白新对话/)
  console.log('Simulated Gemini controls: 13 selections, invalid choices blocked. GPT model discovery and rejection OK.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
