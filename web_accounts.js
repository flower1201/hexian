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
 const p=workspace(webName(n)+' 网页账号','首次登录在专用 Edge 窗口完成。换号或独立登录时，请确认目标账号后手动关闭专用窗口。')
 const note=make(p,'hx-status')
 const buttons=make(p,'hx-line')
 const info=make(p,'st-note')
 function paint(){
  const state=webStatus[n]||{},on=webIds.includes(id)
  note.textContent=state.note||(on?'已连接':'未连接')
  buttons.replaceChildren()
  if(on&&!dlg.open)button(buttons,'进入聊天',()=>directWeb(n))
  for(const [op,label] of [[on?'switch':'login',on?'换号':'浏览器登录'],['manual','独立登录'],['sync','重新同步'],...(on?[['disable','停用']]:[])]){
   button(buttons,label,()=>act(op)).disabled=!!state.busy
  }
  info.textContent=on?('可用模型 · '+(webConfig[n]?.model?.join('、')||'网页默认')):'未通过后台检查时不会发送群聊内容。遇到 403 请在独立窗口检查网站提示。'
 }
 async function act(op){
  clearTimeout(webTimers.get(n))
  if(op!=='list')note.textContent='正在更新账号状态…'
  for(const b of buttons.children)b.disabled=true
  try{
   const result=await api('web',{index:n,op})
   if(result.error){paint();note.textContent=result.error;return}
   if(['switch','manual','login'].includes(op)){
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
function webPicker(){
 const n=tab===11?7:6
 const bar=make($('members'),'web-options')
 bar.style.gridColumn='1 / -1'
 button(bar,'CLI',()=>{pickerWeb=false;renderPicker()},pickerWeb?'':'on')
 button(bar,'网页',()=>{pickerWeb=true;renderPicker()},pickerWeb?'on':'')
 button(bar,pickerWeb?'管理网页账号':'配置 CLI',()=>pickerWeb?webAccount(n):loginPage(tab,document.querySelector('[aria-label="'+(tab===11?'登录 OpenAI':'登录 Gemini')+'"]')))
 $('filters').hidden=pickerWeb
 if(pickerWeb)$('purpose-note').textContent=webIds.includes(800+n)?'加入后，可在输入框上方选择网页实际提供的模型。':'请先通过「管理网页账号」登录。'
}
async function h3Page(){
 const p=workspace('MiniMax H3 · 视频','通过此电脑上的 H3 转接服务调用 ComfyUI。需要另行安装并启动对应服务，生成可能消耗账号额度。')
 const status=make(p,'hx-status','正在检查本地端口…')
 const prompt=field(p,'视频描述','textarea','描述画面、人物动作和镜头运动')
 prompt.rows=4
 prompt.maxLength=4000
 const output=make(p,'')
 async function check(){
  go.disabled=true
  try{
   const s=await api('h3',{op:'status'})
   status.textContent='H3 · 18908 '+(s.bridge?'已监听':'未启动')+'　/　ComfyUI · 8188 '+(s.comfy?'已监听':'未启动')
   go.disabled=!(s.bridge&&s.comfy)
  }catch{status.textContent='无法检查本地服务'}
 }
 const retry=button(p,'重新检测',check)
 const go=button(p,'生成视频',async()=>{
  if(!prompt.value.trim())return prompt.focus()
  if(!confirm('将提示词提交至本机 H3 服务，可能消耗额度。确认生成？'))return
  go.disabled=retry.disabled=true
  status.textContent='正在生成，请保持此窗口打开…'
  try{
   const res=await api('h3',{op:'generate',prompt:prompt.value})
   if(res.error){status.textContent=res.error;return}
   output.replaceChildren()
   const v=make(output,'','','video')
   v.controls=true;v.style.width='100%';v.src=res.url
   v.onloadedmetadata=()=>status.textContent='视频已就绪'
   v.onerror=()=>status.textContent='无法播放，请检查本地文件或视频服务'
   external(output,'在新窗口打开 MP4',res.url)
  }catch{status.textContent='视频请求失败，请检查服务'}
  finally{go.disabled=retry.disabled=false}
 },'st-primary')
 check()
}
