from pathlib import Path
import os,time,secrets,hashlib,hmac,json,threading,subprocess as sp
import accounts
root=Path(__file__).resolve().parent
auth=root/'owner.json'
bindings=root/'roles.json'
mutex=threading.RLock()
sessions={}
attempts=[]
def save(f,x):
    t=f.with_suffix('.new')
    t.write_text(json.dumps(x,ensure_ascii=False),encoding='utf8');t.replace(f)
def session(t):
    return bool(t and sessions.get(t,0)>time.monotonic())
def signin(d):
    with mutex:
        if d.get('op')=='status':return {'new':not auth.exists()}
        now=time.monotonic()
        attempts[:]=[t for t in attempts if t>now-60]
        if len(attempts)>=8:return {'error':'尝试过多，请一分钟后再试'}
        user=d.get('user','').strip()
        pw=d.get('password','')
        fresh=not auth.exists()
        if fresh!=(d.get('op')=='create'):return {'error':'账号状态发生变化，请刷新'}
        if not user or len(user)>64 or not 8<=len(pw)<=256:return {'error':'请填写用户名，密码为 8 至 256 位'}
        rec={'name':user,'salt':secrets.token_hex(16)} if fresh else json.loads(auth.read_bytes())
        code=hashlib.pbkdf2_hmac('sha256',pw.encode(),bytes.fromhex(rec['salt']),600000).hex()
        if fresh:
            rec['hash']=code
            with auth.open('x',encoding='utf8') as f:json.dump(rec,f)
        elif not hmac.compare_digest(code,rec['hash']) or user!=rec['name']:
            attempts.append(now);return {'error':'账号或密码错误'}
        token=secrets.token_urlsafe(32);sessions[token]=now+43200
        return {'token':token}
def roles():
    return json.loads(bindings.read_bytes()) if bindings.exists() else []
def create(d,valid):
    with mutex:
        rows=roles()
        ids=[]
        if not 1<=len(d['members'])<=20:raise ValueError('每次选择 1 到 20 个角色')
        for item in d['members']:
            name=item['name'].strip()[:50];desc=item['desc'].strip()[:2500];base=item['base']
            if not name or not desc or not valid(base) or base>=100000:raise ValueError('请检查角色名称、职责和模型')
            x=dict(name=name,desc=desc,base=base)
            if x not in rows:rows.append(x)
            ids.append(100000+rows.index(x))
        save(bindings,rows)
        return dict(roles=rows,ids=list(dict.fromkeys(ids)))
def launch(d):
    if d.get('tool')=='sky':
        app=root/'Sky/openskydive.exe'
        if not app.exists():raise ValueError('未安装 openSkydive')
        sp.Popen([str(app)],cwd=app.parent)
    else:
        if accounts.state(11)!='ready':raise ValueError('请先连接 OpenAI')
        cwd=Path(d['cwd'].strip())
        if not cwd.is_absolute() or not cwd.is_dir() or cwd.is_symlink() or cwd.resolve()==Path(cwd.anchor):raise ValueError('请选择具体的项目目录')
        text=d['text'].strip()
        if not text or len(text)>12000:raise ValueError('请填写任务，最多 12000 字')
        sp.Popen([accounts.exe(11),'--cd',str(cwd.resolve()),'--sandbox','workspace-write','--ask-for-approval','on-request','--no-alt-screen','--',text],cwd=cwd,creationflags=sp.CREATE_NEW_CONSOLE)
    return {'ok':True}
