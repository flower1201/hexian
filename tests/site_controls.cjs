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
  console.log('Simulated Gemini controls: 13 selections, invalid choices blocked. GPT model discovery and rejection OK.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
