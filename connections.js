let lastInventory={},installedOllama=[],ollamaOffline=false
async function refreshInventory(){
 const state=await api('ollama',{op:'list'})
 if(state.error)throw Error(state.error)
 setLocal(state)
 if(r&&!r.ids.length&&!r.log.length&&localIds.length){r.ids=[localIds[0]];draw()}
 if(dlg.open&&tab===0)renderPicker()
 if(!directory.hidden)renderBook()
}
let localIds=[]
const isLocal=i=>i>=0&&i<3||i>=50000&&i<100000
function setLocal(state){
 if(!state.rows)return
 lastInventory=state
 installedOllama=state.rows.filter(m=>m.installed)
 ollamaOffline=!!state.errors?.some(x=>x.startsWith('无法连接 Ollama'))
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
async function manualLibrary(){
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
  try{
   const payload={name:name.value.trim(),folder:dir.value}
   let res=await api('ollama',{op:'pull',...payload})
   if(res.error?.includes('确认硬件')&&confirm('该版本超过推荐的内存或显存余量，仍要下载？'))res=await api('ollama',{op:'pull',...payload,confirm:true})
   if(res.error)throw Error(res.error)
   watch(res)
  }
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

async function libraryPage(){
 const p=workspace('Ollama 模型库','按本机配置估算单个模型的运行余量。只在点击下载后获取权重，可自选存储位置。')
 const hw=make(p,'om-hw','正在检测电脑配置…')
 const dest=make(p,'st-buttons')
 const folder=make(dest,'','','select')
 folder.setAttribute('aria-label','保存位置')
 folder.add(new Option('Ollama 默认目录',''))
 for(const dir of lastInventory.folders||[])folder.add(new Option(dir,dir))
 folder.value=lastInventory.last||''
 folder.onchange=()=>load()
 button(dest,'选文件夹',async()=>{
  const res=await api('ollama',{op:'folder'})
  if(res.error)return alert(res.error)
  if(!res.path)return
  if(![...folder.options].some(o=>o.value===res.path))folder.add(new Option(res.path,res.path))
  folder.value=res.path;load()
 })
 external(dest,'安装 Ollama','https://ollama.com/download/windows')
 button(dest,'手动输入标签',()=>manualLibrary())
 const actions=make(p,'st-buttons')
 const search=make(actions,'','','input');search.type='search';search.placeholder='搜索模型或标签，如 qwen、14b、q4'
 const filter=make(actions,'','','select');filter.setAttribute('aria-label','模型用途')
 for(const [k,v] of [['','全部用途'],['chat','对话'],['vision','视觉'],['thinking','推理'],['tools','工具'],['embedding','向量嵌入'],['audio','音频']])filter.add(new Option(v,k))
 const sort=make(actions,'','','select');sort.setAttribute('aria-label','模型排序')
 for(const v of ['目录顺序','从小到大','从大到小'])sort.add(new Option(v))
 const tabs=make(p,'st-buttons om-tabs')
 const sync=make(p,'st-note'),jobBox=make(p,'om-job'),list=make(p,'om-list'),pager=make(p,'st-buttons')
 const end=make(p,'st-buttons')
 const refresh=button(end,'刷新目录',()=>load(true))
 button(end,'完成',()=>studioBox.close())
 const active=()=>p.isConnected&&studioBox.open
 const gib=n=>(n/2**30).toFixed(1)+' GiB'
 const size=n=>n>=1e9?+(n/1e9).toFixed(2)+' GB':Math.ceil(n/1e6)+' MB'
 let data,items=[],group=0,page=0,timer,job={},version=0,loading=false
 function rebuild(){
  const known=new Map(installedOllama.map(m=>[m.name.toLowerCase(),m]))
  const rows=data.rows.slice(),seen=new Set(rows.map(x=>x[0].toLowerCase()))
  for(const m of installedOllama)if(!seen.has(m.name.toLowerCase()))rows.push([m.name,m.size,m.chat?[]:['embedding']])
  // Give each family a visible entry before listing additional quantizations.
  const priority=name=>name.endsWith(':latest')?0:/^[0-9.]+[bm]$/i.test(name.split(':')[1])?1:2
  rows.sort((a,b)=>priority(a[0])-priority(b[0]))
  items=rows.map(([name,n,caps])=>{
   const m=known.get(name.toLowerCase()),embed=caps.includes('embedding')||m?.chat===false
   const space=n+2**30<=data.hw.free
   const reason=!space&&!m?'磁盘空间不足':n>data.hw.limit?'内存或显存余量偏低':embed?'非聊天模型':'适合本机'
   return {name,n,caps,m,embed,space,reason,ok:reason==='适合本机'}
  })
  paint()
 }
 function paint(){
  if(!data)return
  const q=search.value.toLowerCase().trim().split(/\s+/)
  const all=items.filter(x=>q.every(k=>x.name.toLowerCase().includes(k))&&(!filter.value||(filter.value==='chat'?!x.embed:x.caps.includes(filter.value))))
  const sets=[all.filter(x=>x.ok),all,all.filter(x=>!x.ok),all.filter(x=>x.m)]
  tabs.replaceChildren()
  ;['推荐','全部','未推荐','已安装'].forEach((label,i)=>{
   const b=button(tabs,label+' '+sets[i].length,()=>{group=i;page=0;paint()})
   b.setAttribute('aria-pressed',group===i)
  })
  const rows=sets[group]
  if(sort.selectedIndex)rows.sort((a,b)=>sort.selectedIndex===1?a.n-b.n:b.n-a.n)
  const pages=Math.max(1,Math.ceil(rows.length/30));page=Math.min(page,pages-1)
  list.replaceChildren()
  if(!rows.length)make(list,'st-note','暂无匹配版本。可切换到「全部」或刷新目录。')
  for(const x of rows.slice(page*30,page*30+30)){
   const row=make(list,'om-item'),desc=make(row,'')
   make(desc,'',x.name,'strong')
   const labels={embedding:'嵌入',tools:'工具',vision:'视觉',thinking:'推理',audio:'音频',decision:'决策'}
   make(desc,'',[size(x.n),...x.caps.map(k=>labels[k]),x.reason].join(' · '),'small')
   const b=button(row,x.m?'已安装':job.state==='running'&&job.name===x.name?'下载中':'下载',async()=>{
    if(!x.ok&&!confirm(x.name+' 约 '+size(x.n)+'，'+x.reason+'。可能无法用于群聊或运行速度较慢。仍要下载吗？'))return
    b.disabled=true
    try{
     const result=await api('ollama',{op:'pull',name:x.name,folder:folder.value,confirm:!x.ok})
     if(result.error){alert(result.error);return}
     job=result.job;showJob();paint();schedule()
    }catch{alert('下载请求失败，请检查合弦服务。')}finally{if(b.isConnected)b.disabled=false}
   })
   b.disabled=!!x.m||!x.space||job.state==='running'
  }
  pager.replaceChildren()
  button(pager,'上一页',()=>{page--;paint();list.scrollTop=0}).disabled=!page
  make(pager,'','第 '+(page+1)+' / '+pages+' 页','small')
  button(pager,'下一页',()=>{page++;paint();list.scrollTop=0}).disabled=page+1>=pages
 }
 function showJob(){
  jobBox.replaceChildren()
  if(!job.name)return
  make(jobBox,'',job.name+' · '+(job.state==='done'?'下载完成':job.state==='error'?job.error:job.status+(job.progress!=null?' · 当前分层 '+job.progress+'%':'')))
  if(job.state==='running'){const bar=make(jobBox,'','','progress');bar.max=100;if(job.progress!=null)bar.value=job.progress}
 }
 function schedule(){
  clearTimeout(timer)
  if(active()&&(job.state==='running'||data?.sync.busy))timer=setTimeout(poll,1500)
 }
 async function poll(){
  if(!active()||loading)return
  try{
   const next=await api('ollama',{op:'status'})
   if(!active())return
   const reload=job.state!==next.job.state||data.sync.busy!==next.sync.busy||Math.floor((next.sync.done||0)/20)!==version
   job=next.job;showJob()
   if(reload)return load()
   data.sync=next.sync;showSync()
  }catch{sync.textContent='连接中断，正在重试…'}
  schedule()
 }
 function showSync(){
  const s=data.sync
  sync.textContent=ollamaOffline&&!folder.value?'默认 Ollama 服务未连接，请启动或选择其他目录。':s.error||(s.busy?'正在同步 '+(s.done||0)+' / '+(s.total||'…')+' 个系列':('官方目录 · '+data.rows.length+' 个版本'+(s.failed?' · '+s.failed+' 个系列同步失败':'')))
 }
 async function load(force=false){
  if(loading)return
  loading=true;refresh.disabled=folder.disabled=true
  try{
   const [next]=await Promise.all([api('ollama',{op:'catalog',refresh:force,folder:folder.value}),refreshInventory()])
   if(!active())return
   if(next.error)throw Error(next.error)
   data=next;version=Math.floor((data.sync.done||0)/20);job=data.job
   const h=data.hw
   hw.textContent=h.cpu+' · 内存 '+gib(h.ram)+'\n'+h.gpu+' · 显存 '+gib(h.vram)+' · 当前磁盘可用 '+gib(h.free)+'\n建议单个对话模型文件不超过 '+size(h.limit)+'。上下文长度和并行运行会增加占用。'
   showSync();showJob();rebuild()
  }catch(e){sync.textContent=e.message;hw.textContent='暂时无法获取模型目录，请刷新重试。'}
  finally{loading=false;refresh.disabled=folder.disabled=false;schedule()}
 }
 search.oninput=filter.onchange=sort.onchange=()=>{page=0;paint();list.scrollTop=0}
 studioBox.addEventListener('close',()=>{clearTimeout(timer);if(data)localStorage.setItem('hexian.ollama.welcome','1');if(job.state==='running')watchOllama()},{once:true})
 await load()
}
let ollamaWatch
function watchOllama(){
 clearTimeout(ollamaWatch)
 ollamaWatch=setTimeout(async()=>{
  try{const d=await api('ollama',{op:'status'});if(d.job.state!=='running'){await refreshInventory();return}}catch{}
  watchOllama()
 },3000)
}
