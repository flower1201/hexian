
const $=id=>document.getElementById(id),names=['DeepSeek R1 · 14B','Qwen 2.5 · 7B','Qwen 2.5 · 3B','Muse Ember 1.1 Free','Flint 1.1 Free','Hy4.1 flash Free','Iceman Free','Nemotron 3.5 Super VL Free','MiMo-V2.6-Flash Free','Big Pickle','我'],colors=['#82aaff','#b49af7','#d6b1ff','#efae81','#91e3d7','#f6cd74','#88cefb','#a1dd8d','#ef92bc','#d2da81','#72e1c3']
let rooms=[],r
const runs=new Map(),busy=()=>runs.has(r)
const fresh=()=>({title:'新群聊',ids:localIds.filter(i=>i===1||i===2),log:[]})
function el(tag,parent,text,fn){let x=document.createElement(tag);x.textContent=text;parent.append(x);if(fn)x.onclick=fn;return x}
let queue=Promise.resolve()
function save(){let snapshot=structuredClone(rooms);return queue=queue.catch(()=>{}).then(()=>api('rooms',snapshot)).catch(()=>{$('status').textContent='保存失败，请检查本地服务';throw Error('保存失败')})}
