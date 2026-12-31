'use strict'
const path=require('node:path')
const fs=require('node:fs')
const {spawn,execFile}=require('node:child_process')

function edgePath(){
 for(const base of [process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA]){
  if(!base)continue
  const exe=path.join(base,'Microsoft','Edge','Application','msedge.exe')
  if(fs.existsSync(exe))return exe
 }
 throw Error('找不到 Microsoft Edge，请先安装或更新 Edge。')
}

// Edge can hand off a new window to a different browser process.
// Match only the exact dedicated profile, including slash and quote variants.
function waitForProfile(dir){
 const powershell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
 const script=String.raw`
 $ErrorActionPreference='Stop'
 $target=$env:HEXIAN_LOGIN_DIR.Replace('/','\').TrimEnd('\')
 $browsers=Get-CimInstance Win32_Process -Filter "Name='msedge.exe'"
 foreach($browser in $browsers){
  $line=$browser.CommandLine
  if(!$line -or $line -match '--type=' -or $line -notmatch '--user-data-dir=(?:"([^"]+)"|([^"\s]+))'){continue}
  $profile=($Matches[1]+$Matches[2]).Replace('/','\').TrimEnd('\')
  if($profile -eq $target){
   $proc=Get-Process -Id $browser.ProcessId -ErrorAction SilentlyContinue
   if($proc -and !$proc.WaitForExit(580000)){exit 2}
  }
 }`
 return new Promise((resolve,reject)=>{
  execFile(powershell,['-NoProfile','-NonInteractive','-Command',script],
   {windowsHide:true,env:{...process.env,HEXIAN_LOGIN_DIR:dir},timeout:590000},
   err=>err?reject(Error('请关闭专用 Edge 窗口，再点「重新同步」。')):resolve({ok:true}))
 })
}

// Only the user interacts with the browser during sign-in. Wait for it to
// release the dedicated profile before the server runs its separate check.
async function login(dir,url){
 if(!path.isAbsolute(dir)||new URL(url).protocol!=='https:')throw Error('登录配置无效')
 dir=path.normalize(dir)
 const exe=edgePath()
 fs.mkdirSync(dir,{recursive:true})
 return new Promise((resolve,reject)=>{
  const child=spawn(exe,['--user-data-dir='+dir,'--no-first-run','--disable-background-mode','--new-window',url],{stdio:'ignore'})
  child.once('error',()=>reject(Error('无法启动 Edge，请检查浏览器安装。')))
  child.once('exit',code=>{
   if(code===0)resolve(waitForProfile(dir))
   else reject(Error('请关闭合弦专用 Edge 窗口，再点「重新同步」。'))
  })
 })
}
module.exports=login
if(require.main===module){
 const [dir,site]=process.argv.slice(2)
 const url={'7':'https://gemini.google.com/app','8':'https://chatgpt.com/'}[site]
 login(dir,url).then(result=>console.log(JSON.stringify(result))).catch(e=>{
  console.log(JSON.stringify({error:e.message}))
  process.exitCode=1
 })
}
