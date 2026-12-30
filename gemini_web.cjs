'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright-core')
const origin='https://gemini.google.com'
const editor='rich-textarea [contenteditable="true"]:visible, .ql-editor[contenteditable="true"]:visible, [contenteditable="true"][role="textbox"]:visible'
const replies='model-response message-content, [id^="model-response-message-content"]'
const stop='button[aria-label*="Stop response" i]:visible, button[aria-label*="Stop generating" i]:visible, button[aria-label*="停止"]:visible, button.stop:visible'
const clean=s=>s.replace(/[\s\u200b\ufeff]+/gu,'')
class Notice extends Error {}
function checkOrigin(p){
 if(new URL(p.url()).origin!==origin)throw new Notice('Gemini 登录已过期或需要验证，请在合弦「网页」面板重新登录。')
}
async function signedIn(p){
 checkOrigin(p)
 return await p.locator(editor).last().isVisible()&&!!await p.locator('a[href*="SignOutOptions"],a[aria-label*="Google Account"],a[aria-label*="Google 帐号"],a[aria-label*="Google 账号"],a[aria-label*="Google 帳戶"],a[href*="accounts.google.com/SignOut"],[data-test-id="account-button"]').count()
}
async function ready(p){
 checkOrigin(p)
 const login=p.locator('a[href*="accounts.google.com/ServiceLogin"]:visible, a[href*="accounts.google.com/InteractiveLogin"]:visible').first()
 const field=p.locator(editor).last()
 for(let i=0;i<50;i++){
  checkOrigin(p)
  if(await login.isVisible()||await p.getByRole('link',{name:/^(Sign in|登录|登入)$/i}).first().isVisible())
   throw new Notice('请在合弦的 G网 窗口登录 Gemini，登录后将自动配置。')
  if(await field.isVisible()&&await p.locator('a[href*="SignOutOptions"],a[aria-label*="Google Account"],a[aria-label*="Google 帐号"],a[aria-label*="Google 账号"],a[aria-label*="Google 帳戶"],a[href*="accounts.google.com/SignOut"],[data-test-id="account-button"]').count())return field
  await p.waitForTimeout(400)
 }
 throw new Notice('未确认 Gemini 网页已登录，请打开登录窗口检查账号、地区或验证提示。')
}
function selection(value){
 if(!value)return null
 if(typeof value!=='string'||!/^(Chat:Auto|Chat:(Helium|Neon|Carbon):(Low|Medium|High)|Work:(Helium|Neon|Carbon))$/.test(value))
  throw new Notice('Gemini 模式、模型或思考等级不匹配，请重新选择。')
 const [mode,model,level]=value.split(':')
 return {mode,model,level}
}
async function configure(p,value){
 const spec=selection(value)
 if(!spec)return
 const {mode,model,level}=spec
 const toggle=p.getByRole('button',{name:mode==='Chat'?/^(Chat|聊天|对话|對話)$/i:/^(Task|Work|任务|工作|任務)$/i}).first()
 const picker=p.getByRole('button',{name:/Open mode picker|模式选择|选择模型|切换模型|模式選擇|选择模式|開啟模式/i}).first()
 const choices=p.locator('[role="menuitemradio"]:visible,[role="option"]:visible')
 const pattern=name=>({Auto:/\bAuto\b|自动|自動/i,Low:/\bLow\b|低/i,Medium:/\bMedium\b|中等|均衡/i,High:/\bHigh\b|高/i})[name]||new RegExp('\\b'+name+'\\b','i')
 const label=async()=>await picker.getAttribute('aria-label',{timeout:3000})||''
 const isSelected=async()=>await toggle.getAttribute('aria-pressed',{timeout:2500})==='true'
 async function waitFor(check){
  for(let i=0;i<30;i++){checkOrigin(p);if(await check())return;await p.waitForTimeout(180)}
  throw new Notice('未能确认 Gemini 已切换到 '+value+'，已取消发送。')
 }
 try{
  checkOrigin(p)
  await toggle.waitFor({timeout:12000})
  await picker.waitFor({timeout:8000})
  if(!await isSelected()){
   await toggle.click({timeout:5000})
   await waitFor(isSelected)
   await p.waitForTimeout(700)
  }
  if(!pattern(model).test(await label())){
   await picker.click({timeout:5000})
   await choices.filter({hasText:pattern(model)}).first().click({timeout:5000})
   await waitFor(async()=>pattern(model).test(await label()))
   await p.waitForTimeout(400)
  }
  const thinking=p.locator('[role="menuitem"]:visible').filter({hasText:/Thinking level|思考等级|思考级别|思考程度|思考層級/i}).first()
  if(level&&!pattern(level).test(await label())){
   await picker.click({timeout:5000})
   await thinking.click({timeout:5000})
   await choices.filter({hasText:pattern(level)}).first().click({timeout:5000})
   await p.waitForTimeout(450)
  }
  // Gemini omits Low from the collapsed label. Confirm its radio state explicitly.
  let checkedLow=false
  if(level==='Low'&&!pattern(level).test(await label())){
   await picker.click({timeout:5000})
   await thinking.click({timeout:5000})
   checkedLow=await choices.filter({hasText:pattern(level)}).first().getAttribute('aria-checked',{timeout:4000})==='true'
   await p.keyboard.press('Escape')
   if(await thinking.isVisible())await p.keyboard.press('Escape')
  }
  const verify=async()=>{
   const name=await label()
   return await isSelected()&&pattern(model).test(name)&&(!level||pattern(level).test(name)||checkedLow&&!/Medium|High|中等|高/i.test(name))
  }
  await waitFor(verify)
  return verify
 }catch(e){
  if(e instanceof Notice)throw e
  throw new Notice('Gemini 网页未提供 '+value+' 或菜单发生变化，未发送消息，请检查网页。')
 }
}
// Inspect the question and answer in one DOM snapshot, including during re-render.
async function readTurn(p,msg){
 return p.evaluate(({msg,replies})=>{
  const norm=s=>s.replace(/[\s\u200b\ufeff]+/gu,'')
  const visible=el=>!el.closest('[hidden],[aria-hidden="true"]')&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'
  const queries=[...document.querySelectorAll('user-query')].filter(visible)
  const final=queries.filter(q=>!q.closest('pending-request'))
  const matches=q=>{
   const parts=[...q.querySelectorAll('.query-text,[data-test-id="query-text"]')]
   const lines=[...q.querySelectorAll('.query-text-line')]
   const texts=parts.map(n=>n.innerText)
   if(lines.length)texts.push(lines.map(n=>n.innerText).join('\n'))
   if(!texts.length)texts.push(q.innerText.replace(/^\s*(?:You said\b|你说|你說|您说)\s*[:：]?\s*/i,''))
   return texts.some(t=>norm(t)===norm(msg))
  }
  const route=location.pathname.match(/\/(?:app|chat)\/([^/]+)/)?.[1]||''
  if(!queries.length)return {state:'empty',route}
  if(!queries.every(matches))return {state:'mismatch',route}
  if(!final.length)return {state:'pending',route}
  const question=final[final.length-1]
  const blocks=[...document.querySelectorAll(replies)].filter(el=>visible(el)&&
    !el.closest('pending-request,user-query')&&(question.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING))
  const answer=blocks[blocks.length-1]
  return {state:'matched',route,text:answer?.innerText.trim()||''}
 },{msg,replies})
}
async function send(p,msg,setting){
 if(setting)await ready(p)
 const verify=await configure(p,setting)
 const input=await ready(p)
 if(!msg.trim()||msg.length>60000)throw new Notice('消息为空或过长，请缩短后再试。')
 if(await p.locator('user-query:visible,model-response:visible').count()||clean(await input.innerText()))throw new Notice('Gemini 当前不是空白新对话，已取消发送。')
 checkOrigin(p)
 await input.fill(msg)
 if(clean(await input.innerText())!==clean(msg))throw new Notice('网页未完整接收输入，已取消发送。')
 const button=p.locator('button.send-button:visible,button[aria-label="Send message" i]:visible,button[aria-label="发送消息"]:visible,button[aria-label="发送"]:visible').last()
 checkOrigin(p)
 if(verify&&!await verify())throw new Notice('发送前 Gemini 切换了模式或模型，已取消发送。')
 if(await button.isVisible())await button.click({timeout:6000})
 else await input.press('Enter')
 let prev='',stable=0,confirmed=false,generating=false,route='',mismatches=0
 const deadline=Date.now()+210000
 while(Date.now()<deadline){
  await p.waitForTimeout(850)
  checkOrigin(p)
  const turn=await readTurn(p,msg)
  if(route&&turn.route&&turn.route!==route)throw new Notice('Gemini 已切换到另一段对话，已停止读取。')
  if(turn.state==='mismatch'){
   stable=0;prev=''
   if(++mismatches>=6)throw new Notice('网页提问与本次任务不一致，已停止读取，避免返回其他对话。')
   continue
  }
  mismatches=0
  if(turn.state==='matched'){
   confirmed=true
   if(!route)route=turn.route
  }
  generating=!!(await p.locator(stop).count())
  if(generating){stable=0;continue}
  if(!confirmed&&Date.now()>deadline-180000&&turn.state==='empty')
    throw new Notice('Gemini 网页未确认收到提问，请打开登录窗口查看是否有提示。')
  if(!turn.text){
   stable=0;prev=''
   if(await p.locator('response-error:visible, .response-error:visible, [data-test-id="error-message"]:visible').count())
    throw new Notice('Gemini 网页报告生成失败，请检查网页的模型权限或用量。')
   continue
  }
  const text=turn.text
  if(!text||clean(text)===clean(msg)){stable=0;continue}
  if(text!==prev){prev=text;stable=0;continue}
  if(++stable<4)continue
  if(!confirmed||turn.state!=='matched')throw new Notice('无法核对网页中的提问，已停止回传，避免返回其他对话。')
  if(/^(I encountered an error doing what you asked|I seem to be encountering an error|Something went wrong|出了点问题|发生错误|我在执行你的请求时遇到了错误)/i.test(text))
    throw new Notice('Gemini 网页生成失败，请稍后重试或到网页版查看提示。')
  return text
 }
 throw new Notice(confirmed&&generating?'Gemini 已收到提问，等待 210 秒仍在生成。请先查看网页原对话，避免重复发送。':'Gemini 网页等待超时。请先查看原对话，避免重复发送。')
}
async function main(){
 const req=JSON.parse(fs.readFileSync(0,'utf8'))
 const dir=path.resolve(process.argv[2])
 if(!fs.existsSync(path.join(dir,'Default')))throw new Notice('请先在合弦的 Gemini 网页窗口登录。')
 const ctx=await chromium.launchPersistentContext(dir,{channel:'msedge',headless:true,timeout:25000,
   viewport:{width:1280,height:900},args:['--disable-background-mode']})
 try{
  const p=await ctx.newPage()
  await p.goto(origin+'/app',{waitUntil:'domcontentloaded',timeout:35000})
  if(req.op==='check'){await ready(p);return {ready:true}}
  if(req.op!=='ask'||typeof req.message!=='string')throw new Notice('消息格式错误。')
  return {text:await send(p,req.message,req.setting)}
 }finally{await ctx.close().catch(()=>{})}
}
module.exports={send,ready,configure,selection,signedIn}
if(require.main===module)main().then(r=>process.stdout.write(JSON.stringify(r))).catch(e=>{
 const error=e instanceof Notice?e.message:/net::|navigation|goto/i.test(e.message)?'Gemini 网页连接失败，请检查代理和网络。':'无法使用 Gemini 网页，请关闭专用登录窗口后再试。'
 process.stdout.write(JSON.stringify({error}))
})
