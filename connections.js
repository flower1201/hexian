let localIds=[]
const isLocal=i=>i>=0&&i<3||i>=50000&&i<100000
function setLocal(state){
 if(!state.rows)return
 localIds=[]
 for(const row of state.rows){
  const i=row.id
  if(i>=50000){
   names[i]=row.name
   short[i]=row.name.replace(/[^a-z0-9.-]/gi,'-').slice(0,26)+'-'+(i-49999)
  }
  if(row.installed&&row.chat)localIds.push(i)
 }
 modelIds.splice(0,modelIds.length,...modelIds.filter(i=>!isLocal(i)),...localIds)
 modelIds.sort((a,b)=>names[a].localeCompare(names[b],'en',{numeric:true}))
}
function external(p,label,url){
 let a=make(p,'',label,'a');a.href=url;a.target='_blank';a.rel='noopener noreferrer'
}
async function loginPage(i,icon){
 const g=i===12
 const p=workspace(g?'登录 Gemini':'登录 OpenAI','合弦会复用已有授权。首次连接请在浏览器里完成登录。')
 const status=make(p,'hx-status','正在检测客户端…')
 const config=await api('cli',{i})
 if(config.error){status.textContent=config.error;return}
 const note=make(p,'st-note')
 external(note,g?'安装 Antigravity CLI':'安装 Codex CLI',g?'https://antigravity.google/docs/getting-started/?tab=cli':'https://developers.openai.com/codex/cli/')
 const path=field(p,'程序路径 · '+config.name,'input','留空自动查找，或粘贴完整的 exe 路径')
 path.value=config.path||''
 const detected=make(p,'st-note','检测结果 · '+(config.detected||'未找到 '+config.name))
 if(config.hint&&!config.detected)button(p,'使用 '+config.hint,()=>path.value=config.hint)
 const proxy=field(p,'本机代理（可选）','input','例如 http://127.0.0.1:10808')
 proxy.value=config.proxy||''
 make(p,'st-note','仅对这个客户端生效，留空沿用系统环境。请只选择可信的官方程序。')
 let seq=0
 async function check(save){
  const n=++seq
  try{
   if(save){
    const result=await api('cli',{op:'save',i,path:path.value,proxy:proxy.value})
    if(result.error){status.textContent=result.error;return}
    verified.delete(i)
    detected.textContent='检测结果 · '+(result.detected||'未找到 '+config.name)
   }
   const ok=await connect(i,status,true,()=>studioBox.open&&p.isConnected&&n===seq)
   if(n===seq)icon.classList.toggle('ready',ok)
  }catch{status.textContent='无法连接合弦服务，请重新打开'}
 }
 button(p,'保存并重新登录',()=>check(true),'st-primary')
 check(false)
}
const sizeText=n=>n>=1073741824?(n/1073741824).toFixed(2)+' GB':(n/1048576).toFixed(1)+' MB'
async function libraryPage(){
 const p=workspace('Ollama 模型库','从官方目录选择版本，或直接输入模型标签。下载完成并通过本地检测后，聊天模型会自动进入通讯录。')
 p.classList.add('hx-library')
 const call=async(op,extra={})=>{
  const res=await api('ollama',{op,...extra})
  if(res.error)throw Error(res.error)
  return res
 }
 const active=()=>p.isConnected&&studioBox.open
 const header=make(p,'hx-line')
 external(header,'下载 Ollama · Windows','https://ollama.com/download/windows')
 external(header,'浏览官方模型库 ↗','https://ollama.com/library')
 button(header,'刷新本地模型',()=>refresh(false))
 const details=make(p,'hx-installed','','details')
 const status=make(details,'hx-status','检测本机服务…','summary')
 const list=make(details,'hx-list')
 const search=field(p,'搜索系列','input','输入 qwen、deepseek、llama…')
 search.type='search'
 const pair=make(p,'hx-pair')
 const family=field(pair,'系列','select'),version=field(pair,'版本','select')
 const hint=make(p,'st-note','正在读取官方目录…')
 const name=field(p,'下载标签','input','例如 qwen2.5:3b-instruct')
 const destination=make(p,'hx-destination')
 const dir=field(destination,'保存到','select')
 dir.add(new Option('Ollama 默认模型目录',''))
 const choose=button(destination,'选择文件夹…',async()=>{
  choose.disabled=true
  try{
   const result=await call('folder')
   if(result.path)addPath(result.path,true)
  }catch(e){msg.textContent=e.message}finally{choose.disabled=false}
 })
 make(p,'st-note','自选目录由合弦单独管理，不改系统设置。下载时请保持合弦服务运行。')
 const bar=make(p,'hx-progress','','progress');bar.hidden=true
 const msg=make(p,'st-note')
 const start=button(p,'下载模型',async()=>{
  start.disabled=true
  try{watch(await call('pull',{name:name.value.trim(),folder:dir.value}))}
  catch(e){msg.textContent=e.message;start.disabled=false}
 },'st-primary')
 function addPath(path,select){
  if(![...dir.options].some(o=>o.value===path))dir.add(new Option(path,path))
  if(select)dir.value=path
 }
 let timer
 async function watch(job){
  clearTimeout(timer)
  if(!job.name)return
  start.disabled=!!job.running
  bar.hidden=!job.running
  if(job.total){bar.max=job.total;bar.value=job.done}else bar.removeAttribute('value')
  msg.textContent=job.name+' · '+(job.running&&job.total?Math.floor(100*job.done/job.total)+'% · ':'')+(job.running?(job.status.startsWith('pulling')?'正在获取模型文件':'正在校验或保存'):job.status)+(job.total&&!job.success?' · '+sizeText(job.done)+' / '+sizeText(job.total):'')
  if(job.running){
   timer=setTimeout(async()=>{
    try{await watch(await call('progress'))}
    catch{msg.textContent='连接中断，请重新打开模型库检查进度';start.disabled=false}
   },1000)
  }else if(job.success)await refresh(false)
 }
 async function refresh(initial){
  try{
   const state=await call('list')
   setLocal(state)
   if(dlg.open&&tab===0)renderPicker()
   if(!directory.hidden)renderBook()
   if(!active())return
   status.textContent='可聊天 '+localIds.length+' 个'+(state.errors.length?' · '+state.errors.join(' · '):' · 本地服务已连接')
   list.replaceChildren()
   for(const row of state.rows.filter(x=>x.installed)){
    const line=make(list,'hx-line')
    const text=make(line,'',row.name)
    make(text,'',row.folder||'默认目录','small')
    make(line,'',sizeText(row.size)+(row.chat?' · 可用':' · 不支持聊天'),'span')
   }
   for(const path of state.folders)addPath(path,initial&&state.last===path)
   if(initial)watch(state.job)
  }catch(e){status.textContent=e.message}
 }
 let families=[],requestId=0
 async function tags(){
  const id=++requestId,model=family.value
  version.replaceChildren()
  name.value=''
  if(!model){hint.textContent='无匹配系列，可手动填写下载标签';return}
  hint.textContent='正在获取可下载版本…'
  try{
   const {items}=await call('catalogue',{family:model})
   if(id!==requestId)return
   for(const item of items)version.add(new Option(item.split(':')[1],item))
   name.value=version.value
   hint.textContent=families.length+' 个系列 · 当前系列 '+items.length+' 个本地版本'
  }catch(e){if(id===requestId)hint.textContent='无法读取版本，请手动填写下载标签'}
 }
 function filter(){
  family.replaceChildren()
  for(const item of families.filter(x=>x.includes(search.value.trim().toLowerCase())))family.add(new Option(item,item))
  tags()
 }
 let delay
 search.oninput=()=>{clearTimeout(delay);delay=setTimeout(filter,350)}
 family.onchange=tags
 version.onchange=()=>name.value=version.value
 name.oninput=()=>{requestId++}
 refresh(true)
 try{
  families=(await call('catalogue')).items
  if(!name.value)filter()
  else for(const item of families)family.add(new Option(item,item))
 }catch{hint.textContent='无法读取官方目录，请手动填写下载标签'}
}
