const webButtons=new Map(),webTimers=new Map()
let webConfig={},webStatus={},webBar,pickerWeb=false
const webName=n=>n===6?'Gemini':'GPT'
function loadConnectionState(result){
 webConfig=result.options||{}
 webStatus=result.status||{}
 loadWeb(result.ids)
 for(const [n,b] of webButtons)b.classList.toggle('ready',result.ids.includes(n))
 if(r)drawWebOptions()
 if(dlg.open)renderPicker()
 if(!directory.hidden)renderBook()
}
function drawWebOptions(){
 if(!webBar||!r)return
 webBar.replaceChildren()
 for(const id of r.ids.filter(i=>i===806||i===807)){
  const n=id-800
  const row=make(webBar,'web-options')
  const enabled=webIds.includes(id)
  button(row,webName(n)+(enabled?' 网页':' · 未连接'),()=>webAccount(n,false))
  if(!enabled)continue
  if(n===6){
   const controls=make(row,'gweb-select')
   gemControls(controls,true,r.webChoices?.[806]?.gemini||'Chat:Auto',setting=>{
    r.webChoices??={}
    r.webChoices[806]={gemini:setting}
    save()
   })
   continue
  }
  const options=webConfig[n]||{}
  for(const [key,label] of [['mode','模式'],['model','模型'],['level','思考强度']]){
   const items=options[key]||[]
   if(!items.length&&key!=='model')continue
   const select=make(row,'','','select')
   select.setAttribute('aria-label',webName(n)+' 网页'+label)
   select.add(new Option(key==='model'?'网页默认':label+' · 自动',''))
   for(const value of items)select.add(new Option(value,value))
   const saved=r.webChoices?.[id]?.[key]
   if(saved&&!items.includes(saved))select.add(new Option('需重选 · '+saved,saved))
   select.value=saved||''
   select.disabled=busy()
   select.onchange=()=>{
    r.webChoices??={}
    r.webChoices[id]??={}
    if(select.value)r.webChoices[id][key]=select.value
    else delete r.webChoices[id][key]
    save()
   }
  }
  button(row,'同步',()=>webAccount(n,false,'sync')).disabled=busy()
 }
 webBar.hidden=!webBar.children.length
}
function directWeb(n){
 const id=n+800
 let room=rooms.find(a=>a.ids.length===1&&a.ids[0]===id)
 if(!room){room={title:webName(n)+' · 网页',ids:[id],log:[]};rooms.unshift(room);save()}
 if(studioBox.open)studioBox.close()
 jump(room)
}
function webAccount(n,shortcut=false,initial=''){
 const id=n+800
 if(shortcut&&webIds.includes(id))return directWeb(n)
 const oldRoom=r
 const p=workspace(webName(n)+' 网页账号','请在普通 Edge 专用窗口中手动登录。看到聊天页面后，请关闭该专用窗口，合弦会自动检查连接。'+(n===7?'同步和回答时会打开 GPT 窗口。如需验证，请在窗口中操作，完成检查前不要关窗。':''))
 const note=make(p,'hx-status')
 const buttons=make(p,'hx-line')
 const info=make(p,'st-note')
 function paint(){
  const state=webStatus[n]||{},on=webIds.includes(id)
  note.textContent=state.busy&&n===7&&/正在检查|正在同步/.test(state.note)?'正在检查 GPT，请在 Edge 中完成网站验证，等待窗口自动关闭。':on?'已连接':state.note||'未连接'
  buttons.replaceChildren()
  if(on&&!dlg.open)button(buttons,'进入聊天',()=>directWeb(n))
  for(const [op,label] of [[on?'switch':'login',on?'换号':'浏览器登录'],['manual','独立登录'],['sync','重新同步'],...(on?[['disable','停用']]:[])]){
   button(buttons,label,()=>act(op)).disabled=!!state.busy
  }
  info.textContent=on?('可用模型 · '+(webConfig[n]?.model?.join('、')||'网页默认')):'通过连接检查后才会发送群聊内容。遇到 403 请在独立窗口查看网站提示，也可改用 CLI 或 API。'
 }
 async function act(op){
  clearTimeout(webTimers.get(n))
  if(op!=='list')note.textContent='正在更新账号状态…'
  for(const b of buttons.children)b.disabled=true
  try{
   const result=await api('web',{index:n,op})
   if(result.error){paint();note.textContent=result.error;return}
   if(['switch','manual','login'].includes(op)){
    delete pickerChoices[id]
    for(const room of rooms)if(room.webChoices)delete room.webChoices[id]
    await save()
   }
   loadConnectionState(result)
   if(p.isConnected)paint()
   if(result.status?.[n]?.busy){
    webTimers.set(n,setTimeout(()=>act('list'),1600))
   }else if(result.ids.includes(n)&&shortcut&&studioBox.open&&p.isConnected&&oldRoom===r&&!input.value.trim()&&!busy()&&!dlg.open){
    directWeb(n)
   }
  }catch{note.textContent='同步中断，请重新同步';for(const b of buttons.children)b.disabled=false}
 }
 paint()
 if(webStatus[n]?.busy)act('list')
 else if(initial)act(initial)
 else if(shortcut&&!webIds.includes(id))act('login')
}
let pickerChoices={},pickerSession=0
async function refreshWebMembers(){
 const session=++pickerSession
 try{
  const result=await api('web',{op:'list'})
  if(session!==pickerSession||!dlg.open||!Array.isArray(result.ids))return
  const changed=JSON.stringify([webIds,webConfig,webStatus])!==JSON.stringify([result.ids.map(n=>800+n),result.options||{},result.status||{}])
  if(changed){
   if(tab>=11&&!webIds.includes(tab===11?807:806)&&result.ids.includes(tab===11?7:6))pickerWeb=true
   loadConnectionState(result)
  }
  if(Object.values(result.status||{}).some(s=>s.busy))setTimeout(()=>{if(session===pickerSession&&dlg.open)refreshWebMembers()},1800)
 }catch{if(session===pickerSession&&dlg.open)$('purpose-note').textContent='刷新网页连接失败，请重新打开群设置。'}
}
function webMemberSettings(id){
 const n=id-800
 const row=make($('members'),'web-options')
 row.style.gridColumn='1 / -1'
 if(id===806){
  gemControls(row,true,pickerChoices[id]?.gemini||'Chat:Auto',value=>{pickerChoices[id]={gemini:value}})
 }else{
  make(row,'','GPT 网页模型','strong')
  const select=make(row,'','','select')
  select.setAttribute('aria-label','GPT 网页模型')
  select.add(new Option('网页默认',''))
  for(const name of webConfig[n]?.model||[])select.add(new Option(name,name))
  const saved=pickerChoices[id]?.model
  if(saved&&!Array.from(select.options).some(o=>o.value===saved))select.add(new Option('需重选 · '+saved,saved))
  select.value=saved||''
  select.onchange=()=>{pickerChoices[id]=select.value?{model:select.value}:{}}
 }
}
function webConnectActions(n,row){
 const active=webStatus[n]?.busy
 const on=webIds.includes(800+n)
 make(row,'',webName(n)+' · '+(on?'已连接':webStatus[n]?.note||'未连接'),'span')
 if(!on)button(row,'登录',()=>webAccount(n,false,'login')).disabled=!!active
 button(row,'重新同步',()=>webAccount(n,false,'sync')).disabled=!!active
}
function webPicker(){
 const n=tab===11?7:6
 const bar=make($('members'),'web-options')
 bar.style.gridColumn='1 / -1'
 button(bar,'CLI',()=>{pickerWeb=false;renderPicker()},pickerWeb?'':'on')
 button(bar,'网页',()=>{pickerWeb=true;renderPicker()},pickerWeb?'on':'')
 button(bar,pickerWeb?'管理网页账号':'配置 CLI',()=>pickerWeb?webAccount(n):loginPage(tab,document.querySelector('[aria-label="'+(tab===11?'登录 OpenAI':'登录 Gemini')+'"]')))
 $('filters').hidden=pickerWeb
 if(pickerWeb){
  $('purpose-note').textContent=webIds.includes(800+n)?'勾选网页成员后可选择模型。':'已登录请先关闭专用窗口，再点「重新同步」。'
  webConnectActions(n,bar)
 }
}
function gemControls(host,show,setting,onChange){
 host.hidden=!show
 if(!show)return
 const key=(setting||'Chat:Auto')+'|'+busy()
 if(host.dataset.selection===key)return
 host.dataset.selection=key;host.replaceChildren()
 const [view,model,level]=(setting||'Chat:Auto').split(':')
 const title=make(host,'','G网','strong')
 title.title='只切换 Gemini 网页模式，不改变合弦本地文件权限。'
 function select(label,items,current){
  const s=make(host,'','','select')
  s.setAttribute('aria-label',label);s.title=label;s.disabled=busy()&&!dlg.contains(host)
  for(const [id,name] of items)s.add(new Option(name,id))
  s.value=current
  return s
 }
 const viewBox=select('Gemini 网页模式',[['Chat','Chat · 对话'],['Work','Work（Task）']],view)
 const models=['Helium','Neon','Carbon']
 if(view==='Chat')models.unshift('Auto')
 const modelBox=select('Gemini 网页模型',models.map(m=>[m,m==='Auto'?'Auto · 自动':m]),model)
 const depth=select('思考等级',[['Low','Low · 低'],['Medium','Medium · 中'],['High','High · 高']],level||'Medium')
 depth.hidden=view==='Work'||model==='Auto'
 viewBox.onchange=modelBox.onchange=depth.onchange=()=>{
  const mode=viewBox.value,m=mode==='Work'&&modelBox.value==='Auto'?'Carbon':modelBox.value
  const next=mode+':'+m+(mode==='Chat'&&m!=='Auto'?':'+depth.value:'')
  gemControls(host,true,next,onChange)
  onChange(next)
 }
}
function h3Controls(){
 h3Bar.hidden=!r?.ids.includes(H3)||taskActive()
 if(h3Bar.hidden)return
 h3Bar.replaceChildren()
 make(h3Bar,'','H3','strong')
 for(const [key,label,options] of [
  ['shape','视频画幅',[['wide','横屏'],['tall','竖屏'],['square','正方形']]],
  ['mode','视频生成模式',[['normal','标准 · 约 4.5 秒'],['quick','快速测试 · 约 1 秒']]]]){
  const pick=make(h3Bar,'','','select')
  pick.setAttribute('aria-label',label)
  for(const [value,title] of options)pick.add(new Option(title,value))
  pick.value=r.h3?.[key]||options[0][0];pick.disabled=busy()
  pick.onchange=()=>{r.h3={...r.h3,[key]:pick.value};save()}
 }
 make(h3Bar,'',r.ids.length>1?'@H3 生成视频，普通消息仅发给其他成员':'输入提示词生成视频','small')
}
async function h3Call(op,data={}){
 let res
 try{res=await fetch('http://127.0.0.1:18908/h3',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,op}),signal:AbortSignal.timeout(60000)})}
 catch{throw Error('H3 服务未响应，请检查本机 18908 端口。')}
 if(!res.ok)throw Error((await res.json()).error||'本机视频服务异常')
 return op==='video'?res.blob():res.json()
}
const h3Wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function submitH3(room,run,text){
 try{
  progress(room,run,'正在连接本机 H3…')
  const service=await api('h3',{op:'status'})
  if(service.error)throw Error(service.error)

  for(let i=0;!(await h3Call('ready')).ready;i++){
   if(run.stopping)return
   if(i>=35)throw Error('H3 尚未就绪，请检查 ComfyUI。')
   await h3Wait(2500)
  }
  if(run.stopping)return
  const {shape='wide',mode='normal'}=room.h3||{}
  const job=await h3Call('generate',{text,shape,mode})
  await appendTo(room,H3,'已提交本地视频任务',false,{video:job})
 }catch(e){await appendTo(room,H3,e.message,true)}
}
const h3URLs=new Set()
function clearH3Videos(){for(const url of h3URLs)URL.revokeObjectURL(url);h3URLs.clear()}
function h3Message(body,bubble,m){
 const job={id:m.video.id,key:m.video.key}
 const area=make(body,'')
 async function load(){
  area.replaceChildren()
  try{
   await api('h3',{op:'status'})
   let missing=0
   while(area.isConnected){
    const info=await h3Call('status',job)
    if(!area.isConnected)return
    if(info.state==='done'){
     const blob=await h3Call('video',job)
     if(!area.isConnected)return
     const url=URL.createObjectURL(blob);h3URLs.add(url)
     const v=make(area,'','','video');v.controls=true;v.src=url
     v.style.cssText='display:block;width:min(420px,55vw);max-height:40vh;border-radius:10px;margin:8px 0;background:#111'
     const a=make(area,'','另存视频','a');a.href=url;a.download=info.name
     bubble.textContent='视频已生成'
     if(!m.finished){m.finished=true;m.text=bubble.textContent;sidebar();save();bottom()}
     return
    }
    if(info.state==='error')throw Error('生成失败，请检查 ComfyUI 队列。')
    if(info.state==='missing'&&++missing>=3)throw Error('未找到任务，请检查本机生成记录。')
    bubble.textContent=info.state==='pending'?'视频排队中…':'正在生成视频…'
    await h3Wait(3000)
   }
  }catch(e){bubble.textContent=e.message;button(area,'重新查询',load,'chip')}
 }
 if(m.finished)button(area,'播放视频',load,'chip')
 else load()
}

function h3Page(){
 let room=rooms.find(a=>a.ids.length===1&&a.ids[0]===H3)
 if(!room){room={title:names[H3],ids:[H3],log:[]};rooms.unshift(room);save()}
 jump(room)
}
