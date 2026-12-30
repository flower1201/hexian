const {chromium}=require('playwright-core'),path=require('path'),fs=require('fs')
const services=[
 ['https://www.doubao.com/chat/','[data-testid="receive_message"] [class*="markdown"],[data-testid="receive_message"]'],
 ['https://chat.deepseek.com/','.ds-markdown'],
 ['https://chatglm.cn/','.markdown-body,.markdown-content,.answer-content'],
 ['https://www.qianwen.com/','.qk-markdown,.markdown-body,[class*="markdown-body"]'],
 ['https://www.kimi.com/','.markdown,.markdown-body,.segment-content'],
 ['https://yuanbao.tencent.com/','.agent-chat__conv--ai .hyc-content-md,.hyc-content-md'],
 ['https://gemini.google.com/app','model-response .markdown,model-response .model-response-text,[data-test-id="model-response"]'],
 ['https://chatgpt.com/','[data-message-author-role="assistant"]']
]
const inputSelector='#prompt-textarea:visible,rich-textarea [contenteditable="true"]:visible,textarea:visible,[contenteditable="true"]:visible'
const controls={
 mode:'button[aria-label*="切换模式"],button[aria-label*="mode" i]:not([aria-label*="model" i]),[data-testid="mode-switcher"]',
 model:'[data-testid="model-switcher-dropdown-button"],[data-test-id="bard-mode-menu-button"],bard-mode-switcher button,button[aria-label*="模型"],button[aria-label*="model" i]',
 level:'button[aria-label*="思考"],button[aria-label*="thinking" i],button[aria-label*="reasoning" i]'
}
const visible='[role=menuitem]:visible,[role=menuitemradio]:visible,[role=option]:visible,[role=radio]:visible,mat-option:visible,[role=menu] button:visible'
function originCheck(p,origin){
 if(new URL(p.url()).origin!==origin)throw Error('请返回官网完成登录，未发送消息')
}
async function signedIn(p,n){
 if(new URL(p.url()).origin!==new URL(services[n][0]).origin)return false
 if(!await p.locator(inputSelector).count())return false
 if(await p.locator('[data-testid="login-button"]:visible,a[href*="/signin"]:visible').count())return false
 const selector=n===7?'[data-testid="profile-button"],[data-testid="accounts-profile-button"],[data-testid="user-menu-button"],button[aria-label*="profile" i],button[aria-label*="个人资料"],a[href^="/c/"]':'a[href*="accounts.google.com/SignOutOptions"],[aria-label*="Google Account"],[aria-label*="Google 帐号"],[aria-label*="Google 账号"],[aria-label*="Google 帳戶"]'
 return p.locator(selector).evaluateAll(nodes=>nodes.some(x=>x.getClientRects().length>0))
}
async function labels(p){
 return p.locator(visible).evaluateAll(nodes=>nodes.map(x=>x.innerText.trim().split('\n')[0].trim()))
}
async function menu(p,key,chosen){
 const trigger=p.locator(controls[key]).filter({visible:true}).first()
 const fail=()=>{throw Error('网页未确认所选模型或模式，已停止发送，请同步后重试')}
 if(!await trigger.count())return chosen?fail():[]
 await trigger.click({timeout:3000})
 await p.locator(visible).first().waitFor({timeout:2200}).catch(()=>{})
 const values=await labels(p)
 if(!chosen){
  await p.keyboard.press('Escape')
  return [...new Set(values.filter(x=>x&&x.length<80&&!/升级|管理|设置|更多|其他模型|upgrade|manage|more models|settings/i.test(x)))].slice(0,60)
 }
 const idx=values.indexOf(chosen)
 if(idx<0||idx!==values.lastIndexOf(chosen)){await p.keyboard.press('Escape');fail()}
 await p.locator(visible).nth(idx).click({timeout:3000})
 await p.waitForTimeout(500)
 await trigger.click({timeout:3000})
 await p.locator(visible).first().waitFor({timeout:2500}).catch(()=>{})
 const rows=await labels(p)
 const selected=rows.indexOf(chosen)
 const marked=selected>=0&&await p.locator(visible).nth(selected).evaluate(x=>x.matches('[aria-checked=true],[aria-selected=true],[data-state=checked]')||!!x.querySelector('[data-icon=check],.mat-pseudo-checkbox-checked,[data-testid=checkmark]'))
 await p.keyboard.press('Escape')
 const match=(await trigger.innerText()).trim().split('\n').includes(chosen)
 if(!marked&&!match)fail()
}
async function send(p,origin,selector,msg,choice={}){
 const input=p.locator(inputSelector).last()
 await input.waitFor({timeout:20000})
 originCheck(p,origin)
 for(const key of ['mode','model','level'])if(choice[key])await menu(p,key,choice[key])
 originCheck(p,origin)
 const results=p.locator(selector+',[data-message-author-role="assistant"]')
 const before=await results.count()
 await input.fill(msg)
 originCheck(p,origin)
 await input.press('Enter')
 let last='',steady=0
 for(let t=0;t<150;t++){
  await p.waitForTimeout(1000)
  originCheck(p,origin)
  if(await results.count()<=before)continue
  const text=(await results.last().innerText({timeout:3000})).trim()
  const norm=x=>x.replace(/\s+/g,'')
  if(!text||norm(text)===norm(msg)||text.startsWith('群聊消息：'))continue
  if(text!==last){last=text;steady=0;continue}
  if(await p.locator('[aria-label*="停止"]:visible,button:has-text("停止生成"):visible,[data-testid*="stop-generating"]:visible,button[aria-label*="stop response" i]:visible').count()){steady=0;continue}
  if(++steady>=4)return text
 }
 throw Error('未匹配到新回答，请检查网站状态')
}
async function main(){
 const n=Number(process.argv[2]),op=process.argv[3]
 const [url,selector]=services[n]
 const login=['login','manual','switch'].includes(op)
 const payload=login?{}:JSON.parse(fs.readFileSync(0,'utf8'))
 const dir=path.join(process.env.LOCALAPPDATA,process.env.HEXIAN_WEB_ROOT||'Hexian','WebProfiles',String(n))
 const context=await chromium.launchPersistentContext(dir,{channel:'msedge',headless:n>=6&&!login,viewport:null})
 try{
  const closed=new Promise(resolve=>context.once('close',resolve))
  const p=context.pages()[0]||await context.newPage()
  const response=await p.goto(url,{waitUntil:'domcontentloaded',timeout:35000})
  if(login){
   if(n>=6&&op==='login'){
    for(let i=0;i<580&&!p.isClosed();i++){
     if(await signedIn(p,n).catch(()=>false)){await p.waitForTimeout(1200);return {ok:true}}
     await new Promise(resolve=>setTimeout(resolve,1000))
    }
   }else await closed
   return {ok:true}
  }
  if(response?.status()===403)throw Error('网站返回 403，请使用独立登录窗口完成验证')
  if(n>=6){
   let ok=false
   for(let i=0;i<16;i++){
    if(await signedIn(p,n)){ok=true;break}
    await p.waitForTimeout(850)
   }
   if(!ok)throw Error('未确认网页登录，请打开独立登录窗口检查账号或验证提示')
   if(op==='probe'){
    const choices={}
    for(const key of n===6?['mode','model','level']:['model']){
     try{choices[key]=await menu(p,key)}catch{await p.keyboard.press('Escape');choices[key]=[]}
    }
    return {choices}
   }
  }
  return {text:await send(p,new URL(url).origin,selector,payload.msg,payload.choice)}
 }finally{await context.close().catch(()=>{})}
}
module.exports=send
module.exports.menu=menu
module.exports.signedIn=signedIn
if(require.main===module)main().then(result=>console.log(JSON.stringify(result))).catch(e=>{
 const message=/^[\u4e00-\u9fff]/.test(e.message)?e.message:'网页连接失败，请检查 Edge、网络或专用登录窗口'
 console.log(JSON.stringify({error:message}))
 process.exitCode=1
})
