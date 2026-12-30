import subprocess as sp, shutil, os,json,threading
from pathlib import Path
from paths import data
from cli_config import exe,settings,configure
import time
pending={}
verified={}
guard=threading.Lock()
def options(i):
    env={k:v for k,v in os.environ.items() if k not in ('OPENAI_API_KEY','GEMINI_API_KEY','GOOGLE_API_KEY','CODEX_API_KEY')}
    proxy=settings(i).get('proxy')
    if proxy:
        env.update(HTTP_PROXY=proxy,HTTPS_PROXY=proxy,NO_PROXY='localhost,127.0.0.1,::1')
    cwd=data/'empty'
    cwd.mkdir(exist_ok=True)
    return dict(cwd=cwd,creationflags=sp.CREATE_NO_WINDOW,env=env)
def state(i,start=False):
    if not Path(exe(i)).is_file():return 'missing'
    with guard:
        if time.monotonic()<verified.get(i,0):return "ready"
        p=pending.get(i)
        if p and p.poll() is None:return 'waiting'
        args=[exe(i),'login']
        try:
            check=sp.run(args+['status' if i==11 else '--status'],capture_output=True,timeout=12,**options(i))
            if check.returncode==0:
                if i==11 and b'chatgpt' not in (check.stdout+check.stderr).lower():return 'other'
                verified[i]=time.monotonic()+90
                return 'ready'
            if not start:return 'offline'
            pending[i]=sp.Popen(args,stdin=sp.DEVNULL,stdout=sp.DEVNULL,stderr=sp.DEVNULL,**options(i))
            return 'waiting'
        except sp.TimeoutExpired:return 'timeout'
        except PermissionError:return 'denied'
        except OSError:return 'failed'
import re
from datetime import datetime,timedelta
def gemini_failure(stdout,stderr):
    # Only inspect CLI diagnostics. Never display prompts or raw command output.
    errors=[stderr or '']
    for line in stdout.splitlines():
        try:
            event=json.loads(line)
        except ValueError:
            continue
        if isinstance(event,dict) and isinstance(event.get('result'),dict):
            result=event['result']
            if result.get('status')=='ERROR':
                errors.append(str(result.get('error','')))
    message=' '.join(errors).lower()
    if 'individual quota reached' in message:
        hint='Gemini 个人额度已用完（429）'
        m=re.search(r'resets in\s+((?:\d+[dhms]\s*)+)',message)
        if m:
            seconds=sum(int(n)*{'d':86400,'h':3600,'m':60,'s':1}[u]
                        for n,u in re.findall(r'(\d+)([dhms])',m[1]))
            if 0<seconds<366*86400:
                reset=datetime.now()+timedelta(seconds=seconds)
                hint+=reset.strftime('，预计本机时间 %Y-%m-%d %H:%M 重置')
        return hint+'。可改选本地模型，或重置后重试。'
    if 'resource_exhausted' in message or 'code 429' in message:
        return 'Gemini 返回 429，可能是限流或额度不足。请用 agy usage 检查剩余额度。'
    if 'unauthenticated' in message or 'code 401' in message:
        return 'Gemini 登录已失效，请重新登录。'
    if 'permission_denied' in message or 'code 403' in message:
        return 'Gemini 拒绝访问，请检查当前账号的模型权限。'
    if 'deadline_exceeded' in message or 'timed out' in message:
        return 'Gemini 请求超时，请检查网络和代理。'
    return 'Gemini 调用失败，客户端未返回可识别的错误原因。'

def chat(i,prompt,variant=None):
    status=state(i)
    if status in ('offline','failed'):
        time.sleep(1)
        status=state(i)
    if status!='ready':
        raise ValueError({'timeout':'登录检查超时，请检查网络和代理','missing':'请在左侧登录页安装或指定 CLI 路径','denied':'Windows 拒绝启动客户端，请检查权限','failed':'无法启动客户端，请检查程序路径'}.get(status,'请在左侧登录页确认账号连接'))
    if i==11:
        args=['exec','--ignore-user-config','--ephemeral','--no-subagents','--skip-git-repo-check','--sandbox','read-only','-c','features.shell_tool=false','-']
        if variant:args[-1:-1]=['--model',variant['model'],'--effort',variant['level'].lower()]
    else:
        args=['--model',variant['model'] if variant else 'gemini-4-neon-low','--disable-slash-commands','--print-timeout','150s','--input-format','stream-json','--output-format','stream-json','-p','']
        prompt=json.dumps({'event':'user','message':{'text':prompt,'content':prompt}})+'\n'
    try:
        p=sp.run([exe(i),*args],input=prompt,capture_output=True,encoding='utf8',errors='replace',timeout=180,**options(i))
    except sp.TimeoutExpired:raise ValueError('模型等待超时，请稍后重试')
    if not p.returncode:
        if i==11:return p.stdout.strip()
        for line in p.stdout.splitlines():
            if not line.startswith('{'):continue
            result=json.loads(line).get('result',{})
            if result.get('status')=='SUCCESS':return result['response'].strip()
    if i==12:
        reason=gemini_failure(p.stdout,p.stderr)
        if '429' not in reason:verified.pop(i,None)
        raise ValueError(reason)
    verified.pop(i,None)
    raise ValueError('模型调用失败，请检查账号权限、网络和用量')
