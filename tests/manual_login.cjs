'use strict'
const assert=require('node:assert/strict')
const cp=require('node:child_process')
const {EventEmitter}=require('node:events')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hexian sign in '))
const launches=[]
cp.spawn=(exe,args,opts)=>{
 const child=new EventEmitter()
 launches.push({exe,args,opts,child})
 return child
}
let release
cp.execFile=(exe,args,options,cb)=>{
 assert.equal(path.basename(exe),'powershell.exe')
 assert.ok(options.env.HEXIAN_LOGIN_DIR.startsWith(tmp))
 release=cb
}
const login=require('../web_login.cjs')
;(async()=>{
 try{
  for(const site of ['gemini.google.com/app','chatgpt.com/']){
   const dir=path.join(tmp,site.split('.')[0])
   let done=false
   const result=login(dir,'https://'+site).then(()=>done=true)
   await new Promise(resolve=>setImmediate(resolve))
   const {exe,args,child}=launches.at(-1)
   assert.equal(path.basename(exe),'msedge.exe')
   assert.deepEqual(args,['--user-data-dir='+dir,'--no-first-run','--disable-background-mode','--new-window','https://'+site])
   assert.equal(done,false)
   child.emit('exit',0)
   await new Promise(resolve=>setImmediate(resolve))
   assert.equal(done,false)
   release(null)
   await result
   assert.equal(done,true)
  }
  const fail=login(tmp,'https://gemini.google.com/app')
  launches.at(-1).child.emit('exit',1)
  await assert.rejects(fail,/重新同步/)
  console.log('Manual login launcher, wait for browser exit and error handling OK')
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
