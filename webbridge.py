import os,threading,subprocess as sp,json,shutil,time
from pathlib import Path
from studio import save,root
from paths import data

store=data/'web-accounts.json'
metadata=data/'web-options.json'
node=(root/'bin/node.exe' if (root/'bin/node.exe').exists() else None) or shutil.which('node.exe') or Path(os.environ['ProgramFiles'])/'nodejs/node.exe'
locks=[threading.Lock() for _ in range(8)]
active={}
status={}
guard=threading.RLock()
def enabled():
    return json.loads(store.read_bytes()) if store.exists() else []
def options():
    return json.loads(metadata.read_bytes()) if metadata.exists() else {}
def args(n):return [node,root/'webbridge.cjs',str(n)]
def snapshot():
    return {'ids':enabled(),'options':options(),'status':status.copy()}
def invoke(n,action,payload,timeout):
    cmd=[*args(n),action]
    if n in (6,7):
        profile=Path(os.environ['LOCALAPPDATA'])/'Hexian/WebProfiles'/str(n)
        if action=='login':
            cmd=[node,root/'web_login.cjs',profile,str(n+1)]
        elif action in ('probe','ask'):
            cmd=[node,root/('gemini_web.cjs' if n==6 else 'chatgpt_web.cjs'),profile]
            timeout=315 if action=='ask' else (120 if n==7 else 85)
            if action=='probe':payload={'op':'check'}
            else:
                choice=payload.get('choice',{})
                setting=choice.get('gemini','Chat:Auto') if n==6 else choice.get('model','default')
                payload={'op':'ask','message':payload['msg'],'setting':setting}
    try:
        p=sp.run(cmd,input=json.dumps(payload,ensure_ascii=False),encoding='utf8',capture_output=True,
                 cwd=root,timeout=timeout,creationflags=sp.CREATE_NO_WINDOW)
    except FileNotFoundError:raise ValueError('请安装 Node.js 并重新启动合弦')
    except sp.TimeoutExpired:raise ValueError('网页操作超时，请在独立窗口检查登录')
    if n>=6 and action=='login' and not p.returncode:return {'ok':True}
    try:res=json.loads(p.stdout)
    except ValueError:raise ValueError('网页转接未启动，请检查 Edge、Node.js 和 playwright-core')
    if res.get('error'):raise ValueError(res['error'][:180])
    if n>=6 and action=='probe':
        if not res.get('ready'):raise ValueError('网页状态未确认')
        return {'choices':{'model':res.get('models',[])} if n==7 else {}}
    return res

def sync(n,action):
    try:
        with locks[n]:
            if action!='sync':
                invoke(n,action,{},650)
            with guard:status[n]={'busy':True,'note':'正在检查后台连接…'}
            for attempt in range(2):
                try:
                    result=invoke(n,'probe',{},75)
                    break
                except ValueError as exc:
                    if attempt or (n==7 and any(t in str(exc) for t in ('403','验证','未登录','窗口已关闭'))):raise
                    time.sleep(1)
            with guard:
                opts=options()
                opts[str(n)]=result.get('choices',{})
                save(metadata,opts)
                ids=enabled()
                if n not in ids:save(store,ids+[n])
                status[n]={'note':'已连接'}
    except Exception as e:
        with guard:status[n]={'note':str(e)[:180] if isinstance(e,ValueError) else '同步失败，请重试'}

def manage(d):
    with guard:
        idx=d.get('index')
        op=d.get('op')
        ids=enabled()
        if op=='list':return snapshot()
        if type(idx)!=int or not 0<=idx<8:return {'error':'未知服务'}
        if idx>=6:
            if status.get(idx,{}).get('busy') or locks[idx].locked():return {'error':'正在登录或回答，请稍后重试'}
            if op not in ('login','switch','manual','sync','disable'):return {'error':'需要先验证网页登录状态'}
            if idx in ids:save(store,[i for i in ids if i!=idx])
            if op in ('switch','manual','login'):
                opts=options()
                opts.pop(str(idx),None)
                save(metadata,opts)
            if op=='disable':
                status[idx]={'note':'已停用'}
            else:
                status[idx]={'busy':True,'note':'请手动登录，进入聊天页后关闭专用窗口' if op!='sync' else '正在同步…'}
                threading.Thread(target=sync,args=(idx,op),daemon=True).start()
            return snapshot()
        p=active.get(idx)
        if p and p.poll() is None:return {'error':'请完成网页登录并关闭该独立窗口后再操作'}
        if op=='login':
            if locks[idx].locked():return {'error':'正在请求该网页'}
            active[idx]=sp.Popen([*args(idx),'login'],cwd=root,creationflags=sp.CREATE_NO_WINDOW,stdout=sp.DEVNULL,stderr=sp.DEVNULL)
            return {'ok':True}
        if op=='enable':
            if not (Path(os.environ['LOCALAPPDATA'])/os.environ.get('HEXIAN_WEB_ROOT','Hexian')/'WebProfiles'/str(idx)/'Default').is_dir():return {'error':'请先打开独立窗口登录'}
            if idx not in ids:ids.append(idx)
        elif idx in ids:ids.remove(idx)
        save(store,ids)
        return snapshot()

def ask(i,h,role,agent=False,selection=None):
    n=i-800
    with locks[n]:
        with guard:
            if n not in enabled():raise ValueError('请先登录并启用此网页成员')
            choice=(selection or {}).get(str(i),{})
            if n==6:
                if not isinstance(choice,dict) or set(choice)-{'gemini'}:raise ValueError('请重新选择 Gemini 网页模式')
            if n==7:
                known=options().get(str(n),{})
                if not isinstance(choice,dict) or any(k!='model' or v not in known.get(k,[]) for k,v in choice.items()):
                    raise ValueError('指定网页选项已失效，请同步后重新选择，消息未发送')
        msg=role if agent else '群聊消息：'+role+'请只回复最后的问题，不调用工具。\n'+json.dumps(h[-24:],ensure_ascii=False)[-12000:]
        if n>=6 and not agent and not role and len(h)==1:msg=h[0][1]
        try:return invoke(n,'ask',{'msg':msg,'choice':choice},245)['text']
        except ValueError as e:
            if n>=6 and ('403' in str(e) or '未确认网页登录' in str(e) or (n==7 and any(t in str(e) for t in ('未登录','人工验证','未确认 ChatGPT')))):
                with guard:
                    save(store,[idx for idx in enabled() if idx!=n])
                    status[n]={'note':str(e)}
            raise
