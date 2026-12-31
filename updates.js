// The service can outlive an Edge window. Check on every window load.
const updater=(()=>{
 const box=make(document.body,'studio-box hx-update','','dialog')
 box.setAttribute('aria-labelledby','hx-version-title')
 const head=make(box,'st-head')
 const title=make(head,'','软件更新','h2')
 title.id='hx-version-title'
 const info=make(box,'st-note')
 info.setAttribute('role','status')
 const meter=make(box,'','','progress')
 meter.max=100
 const notes=make(box,'','查看 GitHub 发布说明 ↗','a')
 notes.target='_blank';notes.rel='noopener noreferrer'
 const actions=make(box,'st-buttons')
 const later=button(actions,'稍后',()=>box.close())
 const install=button(actions,'一键更新',run,'st-primary')
 const prefs=button($('settings-library').parentElement,'检查更新',()=>check(true),'secondary')
 $('settings-library').after(prefs)
 let ready=false,locked=false,latest=null,current='',boot='',last=null,manual=false
 const running=s=>['downloading','backup','installing'].includes(s.phase)
 box.oncancel=e=>{if(locked)e.preventDefault()}
 function show(s){
  if(!s?.phase)return
  last=s
  if(!ready)return
  current=s.current
  prefs.textContent='检查更新 · v'+current
  if(!manual&&!running(s)&&s.phase!=='available')return
  if(!manual&&!box.open&&document.querySelector('dialog[open]')){
   setTimeout(()=>{if(last===s&&!box.open)show(s)},800)
   return
  }
  if(!box.open)box.showModal()
  latest=s.latest
  locked=running(s)
  later.hidden=locked
  later.textContent=s.phase==='available'?'稍后':'关闭'
  install.hidden=locked||!['available','error'].includes(s.phase)
  install.textContent=s.phase==='error'?'重试':s.installable?'一键更新':'打开下载页'
  notes.href='https://github.com/flower1201/hexian/releases/'+(latest?'tag/v'+latest:'latest')
  title.textContent=s.phase==='available'?'发现新版本 v'+latest:locked?'正在更新至 v'+latest:'软件更新'
  info.textContent=({
   available:'当前版本 v'+current+'。'+(s.installable?'更新前将备份本机聊天记录和模型配置。安装完成后自动重启，请重新登录。':'源码版请手动更新源码。安装版和源码版使用不同的数据目录。'),
   current:'当前版本 v'+current+'，已是最新版。',
   checking:'正在连接 GitHub…',error:s.message||'暂时无法检查更新。',
   downloading:'正在下载安装包 · '+s.percent+'%',backup:'安装包已校验，正在备份本机数据…',
   installing:'正在安装，请保持窗口打开。重启期间连接会暂时中断。'
  })[s.phase]
  meter.hidden=!locked
  if(s.phase==='downloading')meter.value=s.percent
  else meter.removeAttribute('value')
 }
 async function check(explicit){
  if(locked)return
  manual=explicit
  prefs.disabled=true
  try{
   let s=await api('updates',{op:'status'})
   if(!s?.phase)return
   boot=s.boot
   if(!explicit&&!s.installable){show(s);return}
   if(explicit)show({...s,phase:'checking'})
   if(!running(s))s=await api('updates',{op:'check'})
   if(s.phase==='checking'||running(s))return monitor(s)
   show(s)
  }catch{if(explicit)show({phase:'error',current,message:'连接更新服务失败，请稍后重试。'})}
  finally{prefs.disabled=false}
 }
 async function monitor(s){
  const deadline=Date.now()+35*60*1000
  let misses=0
  while(Date.now()<deadline){
   show(s)
   if(!running(s)&&s.phase!=='checking')return
   await new Promise(resolve=>setTimeout(resolve,900))
   try{
    const next=await api('updates',{op:'status'})
    if(next.boot!==boot){
     if(next.current!==latest)alert('未切换到目标版本，请检查安装目录并重试。')
     location.reload()
     return
    }
    s=next;misses=0
   }catch{
    if(++misses>90)break
   }
  }
  show({phase:'error',current,message:'暂时无法确认更新结果，请重新打开合弦检查版本。'})
 }
 async function run(){
  if(locked)return
  if(last.phase==='error')return check(true)
  if(!last.installable){window.open(notes.href,'_blank','noopener');return}
  if(runs.size||input.value.trim()||rooms.some(a=>drafts.get(a)?.text?.trim()&&a!==r)){
   info.textContent='请先结束所有正在运行的对话及任务，并保存或清空各会话草稿。'
   return
  }
  install.disabled=true;manual=true
  try{
   await queue
   const s=await api('updates',{op:'install',version:latest})
   if(s.error){info.textContent=s.error;return}
   await monitor(s)
  }catch{show({phase:'error',current,message:'无法开始更新，请确认会话已保存后重试。'})}
  finally{install.disabled=false}
 }
 check(false)
 return ()=>{ready=true;if(last)show(last)}
})()
function updateLoginReady(){updater()}
