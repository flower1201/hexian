const {chromium}=require('playwright-core'),path=require('path'),fs=require('fs')
const services=[
 ['https://www.doubao.com/chat/','[data-testid="receive_message"] [class*="markdown"],[data-testid="receive_message"]'],
 ['https://chat.deepseek.com/','.ds-markdown'],
 ['https://chatglm.cn/','.markdown-body,.markdown-content,.answer-content'],
 ['https://www.qianwen.com/','.qk-markdown,.markdown-body,[class*="markdown-body"]'],
 ['https://www.kimi.com/','.markdown,.markdown-body,.segment-content'],
 ['https://yuanbao.tencent.com/','.agent-chat__conv--ai .hyc-content-md,.hyc-content-md']
]
async function send(p,origin,selector,msg){
 const input=p.locator('textarea:visible,[contenteditable="true"]:visible').last()
 await input.waitFor({timeout:20000})
 if(new URL(p.url()).origin!==origin)throw Error('origin')
 const results=p.locator(selector+',[data-message-author-role="assistant"]')
 const before=await results.count()
 await input.fill(msg)
 if(new URL(p.url()).origin!==origin)throw Error('origin')
 await input.press('Enter')
 let last='',steady=0
 for(let t=0;t<150;t++){
  await p.waitForTimeout(1000)
  if(new URL(p.url()).origin!==origin)throw Error('origin')
  if(await results.count()<=before)continue
  let text=(await results.last().innerText({timeout:3000})).trim()
  if(!text||text===msg||text.startsWith('群聊消息：'))continue
  if(text!==last){last=text;steady=0;continue}
  if(await p.locator('[aria-label*="停止"]:visible,button:has-text("停止生成"):visible,[data-testid*="stop-generating"]:visible').count())continue
  if(++steady>=4)return text
 }
 throw Error('no reply')
}
async function main(){
 let n=Number(process.argv[2]),login=process.argv[3]==='login'
 const [url,selector]=services[n]
 let msg=login?'':fs.readFileSync(0,'utf8')
 const dir=path.join(process.env.LOCALAPPDATA,'STC094','WebProfiles',String(n))
 const context=await chromium.launchPersistentContext(dir,{channel:'msedge',headless:false,viewport:null})
 try{
 let p=context.pages()[0]||await context.newPage()
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:35000})
 if(login){await new Promise(resolve=>context.once('close',resolve));return}
 console.log(JSON.stringify({text:await send(p,new URL(url).origin,selector,msg)}))
 }finally{await context.close().catch(()=>{})}
}
module.exports=send
if(require.main===module)main().catch(()=>process.exitCode=1)
