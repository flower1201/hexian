import os,threading,subprocess as sp,json
from pathlib import Path
from studio import save,root
from paths import data
store=data/'web-accounts.json'
import shutil
node=shutil.which('node.exe') or Path(os.environ['ProgramFiles'])/'nodejs/node.exe'
locks=[threading.Lock() for _ in range(6)]
active={}
guard=threading.Lock()
def enabled():
    return json.loads(store.read_bytes()) if store.exists() else []
def args(n):return [node,root/'webbridge.cjs',str(n)]
def manage(d):
    with guard:
        idx=d.get('index')
        ids=enabled()
        if d.get('op')=='list':return {'ids':ids}
        if type(idx)!=int or not 0<=idx<6:return {'error':'未知服务'}
        p=active.get(idx)
        if p and p.poll() is None:return {'error':'请完成网页登录并关闭该独立窗口后再操作'}
        if d.get('op')=='login':
            if locks[idx].locked():return {'error':'正在请求该网页'}
            active[idx]=sp.Popen([*args(idx),'login'],cwd=root,creationflags=sp.CREATE_NO_WINDOW,stdout=sp.DEVNULL,stderr=sp.DEVNULL)
            return {'ok':True}
        if d.get('op')=='enable':
            if not (Path(os.environ['LOCALAPPDATA'])/'Hexian/WebProfiles'/str(idx)/'Default').is_dir():return {'error':'请先打开独立窗口登录'}
            if idx not in ids:ids.append(idx)
        elif idx in ids:ids.remove(idx)
        save(store,ids)
        return {'ids':ids}
def ask(i,h,role,agent=False):
    n=i-800
    if n not in enabled():raise ValueError('请先在网页面板启用此账号')
    with locks[n]:
        msg='群聊消息：'+role+'请只回复最后的问题，不调用工具。\n'+json.dumps(h[-24:],ensure_ascii=False)[-12000:]
        if agent:msg=role
        p=sp.run(args(n),input=msg,encoding='utf8',capture_output=True,timeout=215,creationflags=sp.CREATE_NO_WINDOW)
        if p.returncode:raise ValueError('网页版未返回可识别的回答，请检查登录、验证提示或改用 API')
        return json.loads(p.stdout)['text']
