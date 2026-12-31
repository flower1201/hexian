import json,subprocess,os,threading,urllib.request,webbrowser,sys,time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from paths import root,data,frozen
os.chdir(root)
(root/'empty').mkdir(exist_ok=True)
port=18907 if frozen else 18906
host=f'127.0.0.1:{port}'
url='http://'+host
models=['deepseek-r1:14b','qwen2.5:7b-instruct','qwen2.5:3b-instruct','muse-ember-1.1-free','flint-v1.1-free','hy4-flash-free','iceman-free','nemotron-3.5-super-vl-free','mimo-v2.6-flash-free','big-pickle']
lock=threading.Lock()
db=data/'rooms.json'
import updates,h3,local_models,accounts,providers,studio,webbridge,member_tasks
models.extend(['我','GPT','Gemini'])
catalog={i:v for i,v in enumerate(json.loads(Path('catalog.json').read_bytes()),13)}
models.extend(v['label'] for v in catalog.values())
from group_review import review_question,corrections
def ask(i,h,task=None,web=None):
    role=''
    if i>=100000:
        persona=studio.roles()[i-100000]
        i=persona['base']
        role='你的角色是'+persona['name']+'，职责：'+persona['desc']+'。请按角色回答，只提供文字建议，不执行操作。'
    if task:
        role=role.split('。请按角色回答')[0]+'\n'+task
    if 800<=i<808:return webbridge.ask(i,h,role,agent=bool(task),selection=web)
    if i<3 or 50000<=i<100000:
        context=json.dumps(h[-24:],ensure_ascii=False)[-12000:]
        system=role if task else role+'你在多人群聊中，只代表自己回答最后的问题，不执行操作。'
        return local_models.chat(i,[dict(role='system',content=system),dict(role='user',content='只输出下一步 JSON' if task else context)],task)
    if i>=1000:return providers.ask(i,h,role,agent=bool(task))
    prompt=role+'你在多人群聊中，你是 '+models[i]+'。只代表自己说话，直接回答用户最后的问题。可以引用或纠正其他成员，避免重复。仅聊天，禁止使用工具、访问文件或执行操作。'
    context=json.dumps(h[-24:],ensure_ascii=False)[-12000:]
    if task:
        prompt=role
        context='只输出下一步 JSON'
    if i in catalog:
        v=catalog[i]
        style='任务模式：以解决问题为目标，给出可执行的方案、关键步骤与验证方法。不要代替用户实际操作。' if v['mode']=='Task' else '对话模式：自然简洁地交流，直接回应问题。'
        return accounts.chat(v['provider'],prompt+('' if task else style)+'\n'+context,v)
    if i in (11,12):return accounts.chat(i,prompt+'\n'+context)
    exe=Path(os.environ.get('OPENCODE_CLI') or root.parent/'opencode/desktop/opencode-cli.exe')
    p=subprocess.run([exe,'run','--archived','--format','json','-m','opencode/'+models[i]],cwd='empty',input=prompt+'\n'+context,encoding='utf8',errors='replace',capture_output=True,timeout=180,creationflags=subprocess.CREATE_NO_WINDOW,env=dict(os.environ,OPENCODE_CONFIG_CONTENT='{"permission":{"*":"deny"}}'))
    out=[]
    for line in p.stdout.splitlines():
        if not line.startswith('{'):continue
        e=json.loads(line)
        if e.get('type')=='error':
            err=e.get('error') or {}
            code=err.get('status')
            if err.get('type')=='provider.free-limit':
                ms=err.get('retryAfterMs')
                wait=f'，建议 {(ms+59999)//60000} 分钟后再试' if isinstance(ms,int) and ms>0 else ''
                raise ValueError('OpenCode 报告免费用量受限'+wait)
            if code==429:raise ValueError('服务暂时限流（429），请稍后再试')
            raise ValueError(f"OpenCode 请求失败（{code or err.get('type','未知错误')}）")
        if e.get('type')=='text':out.append(e['part']['text'])
    if p.returncode and not out:raise ValueError('OpenCode 后台调用失败，请检查原版是否正常运行')
    return '\n'.join(out)
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def reply(self,data,status=200,html=False):
        b=data if html else json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type',('text/html' if html else 'application/json')+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        if self.headers.get('Host')!=host:return self.send_error(403)
        if self.path=='/':return self.reply(Path('index.html').read_bytes(),html=True)
        if not studio.session(self.headers.get('X-Session')):return self.reply({},401)
        if self.path=='/rooms':return self.reply(json.loads(db.read_bytes()) if db.exists() else [])
        self.send_error(404)
    def do_POST(self):
        if self.headers.get('Host')!=host or self.headers.get('Origin')!=url or self.headers.get('X-STC')!='chat':return self.send_error(403)
        n=int(self.headers.get('Content-Length',0))
        if not 0<n<16000000:return self.send_error(413)
        d=json.loads(self.rfile.read(n))
        token=self.headers.get('X-Session')
        if self.path=='/updates':
            op=d.get('op')
            if op=='status':return self.reply(updates.snapshot())
            if op=='check':return self.reply(updates.check())
            if not studio.session(token):return self.reply({},401)
            if op=='install':return self.reply(updates.start(d.get('version')))
            return self.reply({},400)
        with updates.guard:
            if updates.state['phase'] in updates.busy_phases:
                return self.reply({'error':'合弦更新中，请稍后再试'},503)
            updates.active+=1
        try:return self.perform(d,token)
        finally:
            with updates.guard:updates.active-=1
    def perform(self,d,token):
        if self.path=='/signin':return self.reply(studio.signin(d))
        if not studio.session(token):return self.reply({},401)
        if self.path=='/logout':
            studio.sessions.pop(token,None);return self.reply(True)
        if self.path=='/h3':return self.reply(h3.handle(d,url))
        if self.path=='/web':
            try:return self.reply(webbridge.manage(d))
            except Exception:return self.reply({'error':'浏览器启动失败，请检查 Edge 和 Node.js'})
        def selected(i,h,task=None):
            if d.get('web'):return ask(i,h,task=task,web=d['web'])
            return ask(i,h,task=task)
        if self.path=='/task':
            try:return self.reply(member_tasks.handle(token,d,db,selected))
            except Exception:return self.reply({'error':'任务请求失败，请检查目录和本机 Codex 状态'})
        if self.path=='/launch':
            if d.get('tool')!='sky':return self.send_error(400)
            try:return self.reply(studio.launch(d))
            except ValueError as e:return self.reply({'error':str(e)})
            except Exception:return self.reply({'error':'启动失败，请检查程序路径和权限'})
        if self.path=='/rooms':
            with lock:
                tmp=db.with_suffix('.tmp')
                tmp.write_text(json.dumps(d,ensure_ascii=False),encoding='utf8')
                tmp.replace(db)
            return self.reply(True)
        if self.path in ('/cli','/ollama'):
            try:
                if self.path=='/ollama':return self.reply(local_models.handle(d))
                with accounts.guard:
                    result=accounts.configure(d)
                    if d.get('op')=='save':accounts.verified.pop(d['i'],None)
                return self.reply(result)
            except ValueError as e:return self.reply({'error':str(e)[:200]})
            except Exception:return self.reply({'error':'操作失败，请检查网络连接、路径或文件权限'})
        if self.path=='/providers':
            try:return self.reply(providers.handle(d))
            except ValueError as e:return self.reply({'error':str(e)[:120]})
            except Exception:return self.reply({'error':'配置操作失败，请检查输入和本地文件权限'})
        if self.path in ('/account','/login') and d.get('i') in (11,12):
            return self.reply({'state':accounts.state(d['i'],self.path=='/login')})
        def valid(i):
            return type(i) is int and i!=10 and (0<=i<len(models) or 800<=i<808 or 1000<=i<1000+len(providers.load()) or 50000<=i<50000+len(local_models.db["names"]) or 100000<=i<100000+len(studio.roles()))
        if self.path=='/roles':
            try:return self.reply(studio.create(d,valid) if d.get('members') else {'roles':studio.roles()})
            except ValueError as e:return self.reply({'error':str(e)})
        def answer(i,review=None):
            try:
                h=review_question(i,review,d['h']) if review else d['h']
                t=selected(i,h)
                if review:return {'corrections':corrections(i,review,t)}
                return {'text':t} if t else {'error':'没有收到正文，请重试'}
            except ValueError as e:return {'error':str(e)[:100]}
            except Exception:return {'error':'请求失败或超时，请检查模型服务状态'}
        if self.path=='/ask' and valid(d.get('i')):
            return self.reply(answer(d['i']))
        if self.path!='/parallel':return self.send_error(400)
        ids=d.get('ids')
        if not isinstance(ids,list) or not ids or not all(map(valid,ids)) or len(set(ids))!=len(ids):
            return self.send_error(400)
        # A stale client may still request a separate round. Do not resend its prompts.
        if 'review' in d:return self.send_error(409)
        live=d.get('liveReview') is True and len(ids)>1
        from concurrent.futures import ThreadPoolExecutor
        from queue import SimpleQueue
        self.send_response(200)
        self.send_header('Content-Type','application/x-ndjson; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Connection','close')
        self.end_headers()
        # One stream, ordered by completion. The final primary reply closes the round.
        events=SimpleQueue()
        pool=ThreadPoolExecutor(max_workers=len(ids)+(min(4,len(ids)-1) if live else 0))
        pending=set(ids)
        available=set(ids)
        checks=set()
        def submit(i,peer=None):
            future=pool.submit(answer,i,peer)
            if peer:checks.add(future)
            future.add_done_callback(lambda f:events.put((i,peer is not None,f)))
        try:
            for i in ids:submit(i)
            while pending:
                i,is_check,job=events.get()
                result=job.result()
                if is_check:
                    checks.discard(job)
                    if not result.get('corrections'):continue
                else:
                    pending.remove(i)
                    if 'error' in result:available.discard(i)
                row=dict(i=i,**result)
                try:
                    self.wfile.write((json.dumps(row)+'\n').encode())
                    self.wfile.flush()
                except OSError:break
                if not live or is_check or not pending or not result.get('text','').strip():continue
                # Prefer idle participants. Never queue behind a busy web profile.
                candidates=[j for j in ids if j!=i and j in available and
                    not (800<=j<=808 and j in pending)]
                if candidates:
                    reviewer=min(candidates,key=lambda j:j in pending)
                    available.remove(reviewer)
                    submit(reviewer,{i:result['text']})
        finally:
            for job in checks:job.cancel()
            pool.shutdown(wait=False,cancel_futures=True)
def open_window():
    edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
    if edge.is_file():
        subprocess.Popen([edge,'--app='+url,'--window-size=1220,820'])
    else:
        webbrowser.open(url)

if __name__=='__main__':
    if frozen:
        import ctypes
        kernel=ctypes.WinDLL('kernel32',use_last_error=True)
        kernel.CreateEventW.restype=ctypes.c_void_p
        event=ctypes.c_void_p(kernel.CreateEventW(None,True,False,r'Local\HexianServer18907'))
        existing=ctypes.get_last_error()==183
        if not event:raise ctypes.WinError()
        if '--stop' in sys.argv:
            kernel.SetEvent(event)
            sys.exit()
        if existing:
            if '--server-only' not in sys.argv:open_window()
            sys.exit()
    ThreadingHTTPServer.allow_reuse_address=False
    try:s=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    except OSError:
        if frozen:ctypes.windll.user32.MessageBoxW(None,f'端口 {port} 被占用，请关闭冲突程序后重试。','合弦',16)
        sys.exit(f'Cannot open {host}')
    if frozen:
        def stop_listener():
            if kernel.WaitForSingleObject(event,-1)==0:s.shutdown()
        threading.Thread(target=stop_listener,daemon=True).start()
    if '--app' in sys.argv or (frozen and '--server-only' not in sys.argv):
        open_window()
    with s:s.serve_forever()
