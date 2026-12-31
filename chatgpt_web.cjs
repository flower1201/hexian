'use strict'
const fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright-core')
const editor='#prompt-textarea:visible,main form textarea:visible,form[data-type="unified-composer"] textarea:visible'
const fieldValue=field=>field.evaluate(el=>el.tagName==='TEXTAREA'?el.value:el.innerText)
async function loginVisible(p){
 const name=/^(log in|sign in|sign up|登录|注册|登入|註冊)$/i
 return !!await p.locator('[data-testid="login-button"]:visible,[data-testid="signup-button"]:visible').count()||
  await p.getByRole('button',{name}).first().isVisible()||await p.getByRole('link',{name}).first().isVisible()
}
const picker='button[data-testid="model-switcher-dropdown-button"]:visible,button[aria-label*="Model selector" i]:visible,button[aria-label*="模型选择"]:visible'
const submit='button[data-testid="send-button"]:visible,button[aria-label="Send prompt"]:visible,button[aria-label="发送提示"]:visible'
const stop='button[data-testid="stop-button"]:visible,button[aria-label*="Stop streaming" i]:visible,button[aria-label*="停止生成"]:visible'
const normalize=s=>s.replace(/[\s\u200b\ufeff]+/gu,'')
class Notice extends Error {}
function check(p){
 if(new URL(p.url()).origin!=='https://chatgpt.com')throw new Notice('请在 GPT 网页登录窗口完成登录或验证。')
}
async function signedIn(p){
 check(p)
 return await p.locator(editor).first().isVisible()&&
  !await loginVisible(p)&&
  !!await p.locator('[data-testid="accounts-profile-button"]:visible,[data-testid="profile-button"]:visible,button[aria-label*="profile menu" i]:visible,[data-testid="accounts-profile-button-desktop"]:visible').count()
}
async function ready(p,{status=200,timeout=25000}={}){
 const field=p.locator(editor).first()
 const deadline=Date.now()+timeout
 let challenge=false,login=false
 while(Date.now()<deadline){
  if(p.isClosed())throw new Notice('GPT 窗口已关闭，未确认登录。请重新同步。')
  check(p)
  try{
   challenge=!!await p.locator('iframe[src*="challenges.cloudflare.com"]:visible,#challenge-running:visible,#challenge-stage:visible').count()
   login=await loginVisible(p)
   if(!challenge&&!login&&await signedIn(p))return field
   if(login&&!challenge&&Date.now()>deadline-timeout+3500)
    throw new Notice('未登录 ChatGPT，请点「独立登录」，进入聊天页后关闭专用窗口。')
  }catch(e){
   if(e instanceof Notice||!/navigation|context was destroyed|frame was detached/i.test(e.message))throw e
  }
  await p.waitForTimeout(400)
 }
 if(challenge)throw new Notice('ChatGPT 仍需人工验证。请点「重新同步」，在弹出的 Edge 窗口完成验证。')
 if(status===403)throw new Notice('ChatGPT 拒绝访问（HTTP 403）。请在独立登录窗口检查网站提示及网络，或改用 CLI / API。')
 throw new Notice('未确认 ChatGPT 登录状态，请打开独立登录窗口检查。')
}
const modelName=/^(?:GPT[- ]?[0-9][\w. -]*|o[134][\w. -]*|Auto|Instant|Thinking|Pro|Fast|自动|即时|思考|推理|快速|专业)(?:\s|$)/i
async function menu(p,choice){
 check(p)
 const trigger=p.locator(picker).first()
 await trigger.waitFor({state:'visible',timeout:3500}).catch(()=>{})
 if(!await trigger.isVisible()){
  if(choice)throw new Notice('未找到模型菜单，已停止发送。')
  return []
 }
 await trigger.click()
 const items=p.locator('[role="menuitem"]:visible,[role="menuitemradio"]:visible,[role="option"]:visible')
 await items.first().waitFor({timeout:3500}).catch(()=>{})
 const options=new Map()
 for(const item of await items.all()){
  const label=(await item.innerText()).trim().split('\n')[0].trim()
  if(label.length<=50&&modelName.test(label)&&await item.isEnabled()&&!await item.getAttribute('aria-haspopup')&&await item.getAttribute('aria-disabled')!=='true')options.set(label,item)
 }
 if(!choice){await p.keyboard.press('Escape');return [...options.keys()]}
 if(!options.has(choice))throw new Notice('ChatGPT 当前账号未提供所选模型，请刷新模型列表。')
 const item=options.get(choice)
 if(await item.getAttribute('aria-checked')==='true'){await p.keyboard.press('Escape');return}
 await item.click()
 await p.waitForTimeout(650)
 check(p)
 const active=await trigger.innerText()+' '+(await trigger.getAttribute('aria-label')||'')
 if(!active.toLowerCase().includes(choice.toLowerCase())){
  await trigger.click()
  const current=items.filter({hasText:choice}).first()
  if(await current.getAttribute('aria-checked',{timeout:3000})!=='true')throw new Notice('无法确认 ChatGPT 模型，已取消发送。')
  await p.keyboard.press('Escape')
 }
}
async function send(p,message,setting){
 if(typeof message!=='string'||!message.trim()||message.length>60000)throw new Notice('消息为空或过长。')
 if(setting&&setting!=='default')await menu(p,setting)
 const field=await ready(p)
 check(p)
 const users=p.locator('main [data-message-author-role="user"]:visible')
 if(await users.count()||normalize(await fieldValue(field)))throw new Notice('ChatGPT 不是空白新对话，已取消发送。')
 await field.fill(message)
 if(normalize(await fieldValue(field))!==normalize(message))throw new Notice('输入不完整，未发送。')
 check(p)
 await p.locator(submit).first().click({timeout:8000})
 let previous='',steady=0,changes=0,route=''
 const deadline=Date.now()+225000
 while(Date.now()<deadline){
  await p.waitForTimeout(900)
  check(p)
  const id=new URL(p.url()).pathname.match(/^\/c\/([^/]+)/)?.[1]
  if(id&&route&&route!==id)throw new Notice('ChatGPT 对话已切换，停止读取。')
  if(id)route=id
  const state=await p.locator('main [data-message-author-role]:visible').evaluateAll(nodes=>{
   const questions=nodes.filter(n=>n.dataset.messageAuthorRole==='user')
   const q=questions.at(-1)
   const a=nodes.slice(nodes.indexOf(q)+1).filter(n=>n.dataset.messageAuthorRole==='assistant').at(-1)
   return {questions:questions.map(n=>(n.querySelector('.whitespace-pre-wrap')||n).innerText),
    answer:a?[...a.querySelectorAll('.markdown')].map(n=>n.innerText).join('\n').trim():''}
  })
  if(!state.questions.length||state.questions.some(q=>normalize(q)!==normalize(message))){
   if(state.questions.length&&++changes>=6)throw new Notice('ChatGPT 提问与本轮不匹配，停止读取。')
   if(!state.questions.length&&Date.now()>deadline-195000)throw new Notice('ChatGPT 未确认收到提问，请检查网页。')
   steady=0;continue
  }
  changes=0
  if(await p.locator(stop).count()){steady=0;continue}
  if(await p.locator('main [data-testid="conversation-turn-error"]:visible,main [data-testid="regenerate-button"]:visible').count()&&!state.answer)throw new Notice('ChatGPT 网页生成失败，请检查账号和额度。')
  if(!state.answer||previous!==state.answer){previous=state.answer;steady=0;continue}
  if(++steady>=4)return state.answer
 }
 throw new Notice('等待 ChatGPT 回复超时，请查看网页对话，避免重复发送。')
}
async function main(){
 const req=JSON.parse(fs.readFileSync(0,'utf8'))
 const dir=path.resolve(process.argv[2])
 if(!fs.existsSync(path.join(dir,'Default')))throw new Notice('请先登录 ChatGPT 网页。')
 const ctx=await chromium.launchPersistentContext(dir,{channel:'msedge',headless:false,viewport:null,timeout:20000,args:['--disable-background-mode']})
 try{
  const started=Date.now()
  const p=ctx.pages()[0]||await ctx.newPage()
  p.setDefaultTimeout(6500)
  const page=await p.goto('https://chatgpt.com/',{waitUntil:'domcontentloaded',timeout:35000})
  await ready(p,{status:page?.status(),timeout:Math.max(3500,Math.min(40000,50000-(Date.now()-started)))})
  if(req.op==='check')return {ready:true,models:await menu(p).catch(()=>[])}
  if(req.op==='ask')return {text:await send(p,req.message,req.setting)}
  throw new Notice('不支持的操作。')
 }finally{await ctx.close().catch(()=>{})}
}
module.exports={send,menu,ready,signedIn}
if(require.main===module)main().then(v=>process.stdout.write(JSON.stringify(v))).catch(e=>{
 const error=e instanceof Notice?e.message:/has been closed|Target closed/i.test(e.message)?'GPT 同步或回复窗口已关闭。请检查网页状态，避免重复发送。':/net::|goto/i.test(e.message)?'ChatGPT 网络连接失败，请检查代理。':'无法操作 ChatGPT 网页，请关闭专用登录窗口，检查登录状态或页面变化。'
 process.stdout.write(JSON.stringify({error}))
})
