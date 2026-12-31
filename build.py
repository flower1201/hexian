from pathlib import Path
import re,base64
p=Path('reference/public')
def read(n):return (p/n).read_text(encoding='utf8')
s=read('index.html').split('    <dialog id="dlg-room"')[0].split('  <!-- 群设置')[0]
s=s[:s.index('</main>')]+'</main></div>'
s=re.sub(r'<link [^>]*>|<script src=.*?</script>|<div id="boot".*?</div></div>','',s)
s=re.sub(r'<span id="group-tools">.*?<label class="target"', '<span id="group-tools"></span><label class="target"',s,flags=re.S)
s=re.sub(r'<section id="welcome".*?</section>','',s,flags=re.S).replace('id="chat" hidden','id="chat"').replace('autocomplete="off" readonly','autocomplete="off"')
css=''.join(read(n) for n in ['style.css','companions.css','theme.css','settings-tabs.css'])
icon='data:image/png;base64,'+base64.b64encode(Path('hexian.png').read_bytes()).decode()
s=s.replace('</head>','<link rel="icon" href="'+icon+'"><style>'+css.replace('/favicon.png',icon)+'''
#room-folder,#room-perm,#btn-image,#file-input{display:none!important}
.avatar.custom{background:var(--tone);color:white;display:inline-grid;place-items:center;font:700 11px Arial}
.msg .bubble{white-space:pre-wrap;overflow-wrap:anywhere}
#group-tools{min-width:0;overflow-x:auto}
#group-tools .chip{flex-shrink:0}
#group-tools .chip.picked{background:var(--accent);color:white}
#room-from{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#room-form .members{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr))}
#room-form .member-name{white-space:normal}
#room-form input[type=text]{width:100%;border:1px solid var(--faint);padding:9px;border-radius:9px;color:inherit;background:transparent}
#room-form .dlg-actions{display:flex;gap:10px;align-items:center;justify-content:end}
#room-form .danger-text{margin-right:auto}
#status{font-size:12px;color:var(--muted);text-align:center;padding:8px}
#scroller{scrollbar-width:thin}
#providers,#filters,#chosen{display:flex;gap:5px;flex-wrap:wrap;margin:9px 0}
#chosen{max-height:88px;overflow:auto}
#providers button,#chosen button,#filters select{background:var(--select);border:0;color:inherit;font:inherit;padding:7px 10px;border-radius:9px;cursor:pointer}
#providers button.on{background:var(--accent);color:white}
#chosen button{color:var(--accent);font-size:12px}
#filters select{flex:1;min-width:122px;border:1px solid var(--faint)}
#filters option{background:Canvas;color:CanvasText}
#purpose-note{color:var(--muted);display:block;margin:8px 0;line-height:1.5}
#room-form .member-name{overflow-wrap:anywhere}
#at-panel{max-height:45vh;overflow:auto}
</style></head>''')
s+="""
<dialog id="dlg-room" class="sheet"><form id="room-form">
<header class="sheet-head"><h2 id="dlg-title"></h2></header>
<div class="sheet-body">
<section class="form-section"><h3>聊天名称</h3><input id="name" type=text maxlength=60 placeholder="新群聊"></section>
<section class="form-section" id="member-fields"><h3>成员 <small id="member-sub">可跨系列、跨模式多选</small></h3><div id="chosen"></div><div id="providers"></div><div id="filters"><select id="family"></select><select id="purpose"><option value="Chat">Chat · 对话</option><option value="Task">Task · 任务</option></select></div><small id="purpose-note"></small><div id="members" class="members"></div>
<p style="color:var(--muted);font-size:12px">云端成员发言时会收到最近 24 条消息，最多 12,000 字符。GPT 走 ChatGPT 账号，Gemini 走 Google 账号。勾选时如未登录，将打开官方浏览器授权。使用各自账号的额度。</p></section>
</div><footer class="sheet-foot"><div class="dlg-actions"><button type=button class="danger-text" id="del">删除聊天</button><button type=button class="secondary" id="cancel">取消</button><button class="primary" id="apply">完成</button></div></footer>
</form></dialog>
<dialog class="sheet" id="prefs"><header class="sheet-head"><h2>设置</h2></header><div class="sheet-body"><section class="form-section"><button type="button" class="secondary" id="settings-library">Ollama 模型库</button><h3>模型账号</h3><div id="accounts"></div><p style="font-size:12px">登录由官方客户端管理。群聊在本机转接，发言时上下文会发送至对应云端。</p><h3>外观</h3><select id="theme"><option value="">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></section><p>合弦 · 多模型工作台</p><small>Copyright (c) 2026 <a target="_blank" rel="noopener" href="https://github.com/Lenka0605/%43lawChat">Lenka0605</a> · PolyForm Noncommercial 1.0.0</small></div><footer class="sheet-foot"><button id="done" class="primary">完成</button></footer></dialog>
<script>
"""
s+=Path('bootstrap.js').read_text(encoding='utf8')
for name in ('personas','skills'):
 s+='const '+name+'='+Path(name+'.json').read_text(encoding='utf8').replace('<','\\u003c')+';\n'
s+='const variants='+Path('catalog.json').read_text(encoding='utf8')+';\n'
s+=Path('web_accounts.js').read_text(encoding='utf8')+'\n'
s+=Path('connections.js').read_text(encoding='utf8')+'\n'
s+=Path('chat.js').read_text(encoding='utf-8-sig')+'\n'+Path('updates.js').read_text(encoding='utf8')+'\n</script></body></html>'
s=s.replace('</style></head>',Path('roster.css').read_text(encoding='utf-8-sig')+'</style></head>')
s=s.replace('</style></head>',Path('wechat.css').read_text(encoding='utf-8-sig')+'</style></head>').replace('<title>ClawChat</title>','<title>合弦</title>')
s=s.replace('</style></head>',Path('contacts.css').read_text(encoding='utf-8-sig')+'</style></head>')
s=s.replace('</style></head>',Path('api-ui.css').read_text(encoding='utf-8-sig')+'</style></head>')
s=s.replace('</style></head>',Path('studio.css').read_text(encoding='utf-8-sig')+'</style></head>').replace('<html lang="zh-CN">','<html class="locked" lang="zh-CN">')
s=s.replace('</style></head>',Path('inline.css').read_text(encoding='utf-8-sig')+'</style></head>')
s=s.replace('clawchat.theme','hexian.theme').replace('messageHandlers.clawchat','messageHandlers.hexian').replace('ClawChat','合弦')
s=s.replace('</style></head>', '''.st-logo{display:flex;align-items:center;gap:12px;font-weight:600;letter-spacing:.5px}
.st-logo:before{content:"";display:block;width:46px;height:46px;flex:none}
.st-logo:before,.wx-rail .wx-face,#app #messages .wx-face{background:transparent url("'''+icon+'''") center/contain no-repeat;border-radius:0}
.st-logo{font-size:15px;color:var(--ink)}
.wx-rail .wx-face{transition:transform .16s ease}
.wx-rail .wx-face:hover{transform:translateY(-1px)}
</style></head>''')
s=s.replace('</style></head>',Path('finish.css').read_text(encoding='utf8')+'</style></head>')
Path('index.html').write_text(s,encoding='utf8')


