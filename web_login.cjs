'use strict'
const path=require('node:path')
const {chromium}=require('playwright-core')
async function login(){
 const [dir,site]=process.argv.slice(2)
 const gpt=site==='8'
 const home=gpt?'https://chatgpt.com/':'https://gemini.google.com/app'
 const origin=new URL(home).origin
 const bridge=require(gpt?'./chatgpt_web.cjs':'./gemini_web.cjs')
 const ctx=await chromium.launchPersistentContext(dir,{channel:'msedge',headless:false,viewport:null,args:['--disable-background-mode']})
 try{
  const p=ctx.pages()[0]||await ctx.newPage()
  await p.goto(home,{waitUntil:'domcontentloaded',timeout:45000}).catch(()=>{})
  // Authentication is manual. Only watch for the signed-in chat interface.
  let since=0
  while(!p.isClosed()){
   await p.waitForTimeout(1000)
   if(new URL(p.url()).origin!==origin||ctx.pages().some(other=>other!==p&&other.url()!=='about:blank')){since=0;continue}
   if(!await bridge.signedIn(p).catch(()=>false)){since=0;continue}
   if(!since)since=Date.now()
   if(Date.now()-since>2500)return
  }
 }finally{await ctx.close().catch(()=>{})}
}
login().catch(()=>{process.exitCode=1})
