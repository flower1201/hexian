"""Local Ollama library. Only installed chat models can receive user messages."""
import functools,psutil,winreg,ollama_catalog as catalog
import atexit,json,os,re,shutil,socket,subprocess,threading,time,urllib.request,urllib.error
from pathlib import Path
from paths import data,root

file=data/'ollama-library.json'
builtin=['deepseek-r1:14b','qwen2.5:7b-instruct','qwen2.5:3b-instruct']
db=json.loads(file.read_bytes()) if file.exists() else {'names':[],'folders':[],'last':''}
legacy=Path('D:/Ollama/models')
if legacy.is_dir() and str(legacy) not in db['folders']:db['folders'].append(str(legacy))
lock=threading.RLock()
servers={}
job={}
cache={}
direct=urllib.request.build_opener(urllib.request.ProxyHandler({}))
pattern=r'[a-z0-9][a-z0-9._-]{0,127}'
offline='无法连接 Ollama，请先安装并启动，然后在「Ollama 模型库」刷新'

def save():
    tmp=file.with_suffix('.tmp')
    tmp.write_text(json.dumps(db),encoding='utf8')
    tmp.replace(file)

def tag(s):
    s=s.strip().lower()
    if not re.fullmatch(pattern+'(?:/'+pattern+')?(?::'+pattern+')?',s):raise ValueError('请输入模型名:版本，例如 qwen2.5:3b')
    if s.endswith((':cloud','-cloud')):raise ValueError('云端版本没有本地权重，请选择可下载版本')
    return s if ':' in s else s+':latest'

def catalogue(family):
    if family and not re.fullmatch(pattern,family):raise ValueError('无效系列')
    if family in cache and time.monotonic()-cache[family][0]<3600:return cache[family][1]
    url='https://ollama.com/library'+('/'+family+'/tags' if family else '')
    with urllib.request.urlopen(url,timeout=25) as response:
        html=response.read(16000000).decode('utf8','replace')
    links=re.findall(r'href="/library/('+ (re.escape(family)+':' if family else '')+pattern+')"',html.lower())
    result=list(dict.fromkeys(x for x in links if not x.endswith((':cloud','-cloud'))))
    if not result:raise ValueError('目录暂不可用，请手动输入模型名和版本')
    cache[family]=(time.monotonic(),result)
    return result

def request(port,route,body=None,timeout=3):
    raw=None if body is None else json.dumps(body).encode()
    req=urllib.request.Request('http://127.0.0.1:%s/api/%s'%(port,route),raw,{'Content-Type':'application/json'})
    return direct.open(req,timeout=timeout)

def read(port,route,body=None,timeout=3):
    with request(port,route,body,timeout) as response:return json.load(response)

def binary():
    found=shutil.which('ollama.exe')
    if found:return found
    path=Path(os.environ['LOCALAPPDATA'])/'Programs/Ollama/ollama.exe'
    return str(path) if path.is_file() else ''

@atexit.register
def cleanup():
    for proc,port in list(servers.values()):
        if proc.poll() is None:proc.terminate()

def service(folder):
    if not folder:return 11434
    if Path(folder)==Path('D:/Ollama/models'):
        try:
            read(11435,'version',timeout=.6)
            return 11435
        except (OSError,ValueError):pass
    with lock:
        if folder not in db['folders'] or not Path(folder).is_dir():raise ValueError('下载目录不可用，请重新选择')
        if folder in servers and servers[folder][0].poll() is None:return servers[folder][1]
        exe=binary()
        if not exe:raise ValueError('自定义目录需要安装 Ollama for Windows')
        with socket.socket() as s:
            s.bind(('127.0.0.1',0))
            port=s.getsockname()[1]
        env=dict(os.environ,OLLAMA_HOST='127.0.0.1:'+str(port),OLLAMA_MODELS=folder,OLLAMA_NO_CLOUD='1')
        p=subprocess.Popen([exe,'serve'],env=env,cwd=root,creationflags=subprocess.CREATE_NO_WINDOW,
                           stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for _ in range(70):
            if p.poll() is not None:break
            try:
                read(port,'version',timeout=.5)
                servers[folder]=(p,port)
                return port
            except OSError:time.sleep(.15)
        if p.poll() is None:p.terminate()
        raise ValueError('自定义目录服务启动失败，请检查 Ollama 版本与目录权限')

def installed(port):
    return {m['name'].lower():m for m in read(port,'tags')['models'] if not m.get('remote_model') and not m.get('remote_host') and not m['name'].endswith((':cloud','-cloud'))}

def usable(port,name):
    info=read(port,'show',{'model':name},12)
    if info.get('remote_model') or info.get('remote_host'):return False
    return 'completion' in info.get('capabilities',['completion'])

def snapshot():
    found={}
    errors=[]
    for folder in ['',*db['folders']]:
        try:
            port=service(folder)
            for name,m in installed(port).items():
                if name in found:continue
                key=(port,m.get('digest') or name)
                if key not in cache:
                    try:cache[key]=usable(port,name)
                    except (OSError,ValueError):continue
                found[name]=dict(folder=folder,size=m.get('size',0),chat=cache[key])
        except (OSError,ValueError,KeyError) as e:errors.append((folder+' · '+str(e) if folder else offline))
    with lock:
        new=[n for n in found if n not in builtin+db['names']]
        if new:
            db['names'].extend(new)
            save()
        rows=[dict(id=i if i<3 else 50000+i-3,name=n,installed=n in found,**found.get(n,{})) for i,n in enumerate(builtin+db['names'])]
        return dict(rows=rows,errors=errors,folders=db['folders'],last=db['last'],job=job.copy())

def name_for(i):
    if 0<=i<3:return builtin[i]
    if 50000<=i<50000+len(db['names']):return db['names'][i-50000]
    raise ValueError('模型不存在')

def chat(i,messages,task):
    name=name_for(i)
    online=False
    for folder in ['',*db['folders']]:
        try:
            port=service(folder)
            have=installed(port)
            online=True
        except (OSError,ValueError):continue
        if name not in have:continue
        try:
            if not usable(port,name):raise ValueError('此版本不支持本地聊天')
            body=dict(model=name,stream=False,messages=messages,options=dict(num_ctx=8192,num_predict=2048))
            if task:body.update(format='json',think=False)
            return read(port,'chat',body,300)['message']['content'].strip()
        except urllib.error.HTTPError as e:
            msg=json.loads(e.read()).get('error','模型启动失败')
            raise ValueError('Ollama · '+msg[:150])
        except OSError:raise ValueError('Ollama 连接中断或推理超时，请检查可用内存')
    raise ValueError(name+' 尚未下载，请打开「Ollama 模型库」' if online else offline)

def pull(name,folder):
    try:
        port=service(folder)
        layers={}
        with request(port,'pull',{'model':name,'stream':True},1200) as response:
            for line in response:
                row=json.loads(line)
                if row.get('error'):raise ValueError(row['error'])
                if row.get('total'):
                    layers[row.get('digest','')]=(row.get('completed',0),row['total'])
                job.update(status=row['status'],done=sum(x for x,y in layers.values()),total=sum(y for x,y in layers.values()))
        if job['status']!='success' or name not in installed(port):raise ValueError('未完成下载，请重试')
        job.update(status='下载完成',done=job.get('total',0),success=True)
    except urllib.error.HTTPError as e:
        job.update(status='下载失败，请核对版本及 Ollama 版本（HTTP %s）'%e.code)
    except OSError:job.update(status=offline if not folder else '下载连接中断，请检查网络及剩余空间')
    except Exception as e:job.update(status='下载失败 · '+str(e)[:220])
    finally:job.update(running=False)

GiB=2**30
@functools.lru_cache(maxsize=1)
def hardware():
    with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,r'HARDWARE\DESCRIPTION\System\CentralProcessor\0') as k:
        cpu=winreg.QueryValueEx(k,'ProcessorNameString')[0].strip()
    gpu='未检测到独立显存';vram=0
    try:
        out=subprocess.check_output(['nvidia-smi','--query-gpu=name,memory.total','--format=csv,noheader,nounits'],timeout=5,creationflags=subprocess.CREATE_NO_WINDOW,text=True)
        vram,gpu=max((int(n)*2**20,g) for g,n in (line.rsplit(',',1) for line in out.splitlines()))
    except (OSError,ValueError,subprocess.SubprocessError):
        try:
            out=subprocess.check_output(['powershell.exe','-NoProfile','-Command','Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json -Compress'],timeout=8,creationflags=subprocess.CREATE_NO_WINDOW,text=True)
            devices=json.loads(out)
            vram,gpu=max((int(d.get('AdapterRAM') or 0),d['Name']) for d in (devices if isinstance(devices,list) else [devices]))
        except Exception:pass
    ram=psutil.virtual_memory().total
    limit=min(ram*.70,vram*.76 if vram>=4*GiB else ram*.45)
    return dict(cpu=cpu,ram=ram,gpu=gpu,vram=vram,limit=int(limit))

def disk(folder):
    p=Path(folder or os.environ.get('OLLAMA_MODELS') or Path.home()/'.ollama/models')
    if folder and folder not in db['folders']:raise ValueError('请重新选择目录')
    while not p.exists() and p!=p.parent:p=p.parent
    return shutil.disk_usage(p).free

def info():
    with catalog.lock:sync=dict(catalog.progress)
    with lock:j=job.copy()
    if j:
        j.update(state='running' if j['running'] else 'done' if j.get('success') else 'error',
                 error=j['status'],progress=round(100*j.get('done',0)/j['total'],1) if j.get('total') else None)
    return {'sync':sync,'job':j}

def handle(d):
    op=d.get('op')
    if op=='list':return snapshot()
    if op=='status':return info()
    if op=='catalog':
        catalog.start(bool(d.get('refresh')))
        with catalog.lock:rows=[[name,size,item['caps']] for item in catalog.library.values() for name,size in item['tags'].items()]
        folder=d.get('folder',db.get('last',''))
        return dict(rows=rows,hw=dict(hardware(),free=disk(folder)),**info())
    if op=='catalogue':return {'items':catalogue(d.get('family',''))}
    if op=='progress':return job.copy()
    if op=='folder':
        from member_tasks import folder
        path=folder('选择模型存储目录（建议使用独立文件夹）')['path']
        if not path:return {}
        p=Path(path).resolve()
        if not re.match(r'^[a-zA-Z]:\\',str(p)) or p==Path(p.anchor) or p.is_relative_to(root) or p.is_relative_to(data):
            raise ValueError('请选择本机独立文件夹，不能选择整盘或合弦程序目录')
        if not binary():raise ValueError('请先安装 Ollama for Windows')
        with lock:
            if str(p) not in db['folders']:db['folders'].append(str(p))
            save()
        return {'path':str(p)}
    if op=='pull':
        name=tag(d['name'])
        folder=d.get('folder','')
        with catalog.lock:
            tags=catalog.library.get(name.split(':')[0],{}).get('tags',{})
            size=next((v for k,v in tags.items() if k.lower()==name),None)
        if size and size+GiB>disk(folder):raise ValueError('磁盘空间不足，需另留 1 GiB 余量')
        if size and size>hardware()['limit'] and d.get('confirm') is not True:raise ValueError('请在推荐目录确认硬件占用后下载')
        with lock:
            if folder and folder not in db['folders']:raise ValueError('请重新选择目录')
            if job.get('running'):raise ValueError('请等待当前下载完成')
            db['last']=folder
            save()
            job.clear()
            job.update(name=name,folder=folder,status='准备下载',running=True)
            threading.Thread(target=pull,args=(name,folder),daemon=True).start()
            return dict(job,job=info()['job'])
    raise ValueError('不支持的操作')
