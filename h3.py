"""Local adapter for Hexian and the installed ComfyUI H3 workflow."""
import copy, json, os, re, secrets, socket, subprocess, threading, time
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import build_opener, ProxyHandler, Request

from paths import root
ROOT=Path(os.environ.get('HEXIAN_H3_HOME') or 'D:/MiniMaxH3')
w=json.loads((root/'H3-workflow/H3-16GB.json').read_bytes())['nodes'][-1]['widgets_values']
p={}
def node(i,c,**kw):
 p[str(i)]={'class_type':c,'inputs':kw}
 return [str(i),0]
v=node(119,'VAELoader',vae_name=w[7])
av=node(120,'VAELoader',vae_name=w[8])
m=node(127,'UNETLoader',unet_name=w[5],weight_dtype='default')
clip=node(128,'CLIPLoader',clip_name=w[6],type='minimax',device='default')
cond=node(131,'MiniMaxH3ImageToVideo',clip=clip,vae=v,prompt=w[0],width=384,height=224,length=22)
m=node(134,'LoraLoaderModelOnly',model=m,lora_name=w[10],strength_model=1.0)
m=node(151,'MiniMaxH3ContextWindows',model=m,context_length=124,context_overlap=39,fuse_method='pyramid',freenoise=True,split_conds_to_windows=False)
g=node(126,'BasicGuider',model=m,conditioning=cond)
noise=node(129,'RandomNoise',noise_seed=7361)
sampler=node(123,'KSamplerSelect',sampler_name='res_multistep')
sigmas=node(124,'BasicScheduler',model=m,scheduler='simple',steps=2,denoise=1.0)
lat=node(125,'SamplerCustomAdvanced',noise=noise,guider=g,sampler=sampler,sigmas=sigmas,latent_image=['131',1])
images=node(122,'VAEDecode',samples=lat,vae=v)
audio=node(121,'VAEDecodeAudio',samples=lat,vae=av)
vid=node(130,'CreateVideo',images=images,audio=audio,fps=24.)
node(170,'SaveVideo',video=vid,filename_prefix='video/H3_check',format='auto',**{'format.codec':'auto'})

template=p
API = 'http://127.0.0.1:8188/api'
OUT = ROOT / 'ComfyUI_windows_portable/ComfyUI/output/video'
ORIGINS = {'http://127.0.0.1:18906','http://127.0.0.1:18907'}
LOCK = threading.Lock()
started = 0
sizes = {'wide': (640,352), 'tall': (352,640), 'square': (480,480)}

def call(path, data=None, timeout=10):
    req = Request(API + path, None if data is None else json.dumps(data).encode(),
                  {'Content-Type':'application/json'})
    with build_opener(ProxyHandler({})).open(req, timeout=timeout) as r:
        return json.load(r)

def ready():
    global started
    try:
        return 'devices' in call('/system_stats', timeout=3)
    except OSError:
        with socket.socket() as sock:
            if sock.connect_ex(('127.0.0.1',8188)) == 0:
                return False
        with LOCK:
            if time.monotonic() - started > 120 or not started:
                home=ROOT/'ComfyUI_windows_portable'
                python=home/'python_embeded/python.exe'
                if not python.is_file() or not (home/'ComfyUI/main.py').is_file():
                    raise OSError('缺少 ComfyUI 便携环境')
                paths=ROOT/'paths.yaml'
                if not paths.exists():paths=root/'H3-workflow/paths.yaml'
                cache=ROOT/'cache'
                cache.mkdir(exist_ok=True)
                env=dict(os.environ,TEMP=str(cache),TMP=str(cache),HF_HUB_OFFLINE='1')
                for key,sub in [('HF_HOME','hf'),('TORCH_HOME','torch'),('TORCHINDUCTOR_CACHE_DIR','inductor'),('CUDA_CACHE_PATH','cuda'),('TRITON_CACHE_DIR','triton'),('PYTORCH_KERNEL_CACHE_PATH','kernels')]:
                    env[key]=str(cache/sub)
                subprocess.Popen([python,'-s','ComfyUI/main.py','--windows-standalone-build','--listen','127.0.0.1',
                    '--port','8188','--extra-model-paths-config',paths,'--reserve-vram','1.5',
                    '--preview-method','none','--disable-auto-launch','--offline'],cwd=home,env=env,
                    creationflags=subprocess.CREATE_NO_WINDOW, stdin=subprocess.DEVNULL,
                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                started=time.monotonic()
        return False

def generate(data):
    text = data['text'].strip()
    if not 1 <= len(text) <= 3000:
        raise ValueError()
    width,height = sizes[data['shape']]
    frames,steps = {'quick':(22,2),'normal':(107,8)}[data['mode']]
    if frames == 22:
        width,height = {'wide':(384,224),'tall':(224,384),'square':(288,288)}[data['shape']]
    graph = copy.deepcopy(template)
    graph['131']['inputs'].update(prompt=text,width=width,height=height,length=frames)
    graph['124']['inputs']['steps']=steps
    graph['129']['inputs']['noise_seed']=secrets.randbits(48)
    key = secrets.token_hex(16)
    graph['170']['inputs']['filename_prefix']='video/HexianH3_'+key
    result = call('/prompt', {'prompt':graph}, 45)
    return {'id':result['prompt_id'],'key':key}

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def allowed(self):
        return (self.headers.get('Host')=='127.0.0.1:18908' and
                self.headers.get('Origin') in ORIGINS and self.path=='/h3')
    def send(self,value,code=200):
        video = isinstance(value,bytes)
        body = value if video else json.dumps(value).encode()
        self.send_response(code)
        self.send_header('Access-Control-Allow-Origin',self.headers['Origin'])
        self.send_header('Vary','Origin')
        self.send_header('Access-Control-Allow-Headers','Content-Type')
        self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Type','video/mp4' if video else 'application/json')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_OPTIONS(self):
        if not self.allowed(): return self.send_error(403)
        self.send({})
    def do_POST(self):
        if not self.allowed() or self.headers.get_content_type()!='application/json':
            return self.send_error(403)
        try:
            length=int(self.headers.get('Content-Length',0))
            if not 0<length<=24000: raise ValueError()
            data=json.loads(self.rfile.read(length))
            op=data['op']
            if op=='ready': return self.send({'ready':ready()})
            if op=='generate': return self.send(generate(data))
            job,key=data['id'],data['key']
            if not re.fullmatch('[0-9a-f-]{36}',job) or not re.fullmatch('[0-9a-f]{32}',key):
                raise ValueError()
            file=next(OUT.glob('HexianH3_'+key+'_[0-9]*_.mp4'),None)
            hist=call('/history/'+job).get(job)
            if file and file.resolve().is_relative_to(OUT.resolve()) and file.stat().st_size and (hist or time.time()-file.stat().st_mtime>10):
                if op=='video': return self.send(file.read_bytes())
                return self.send({'state':'done','name':file.name})
            if op!='status': raise ValueError()
            if hist and hist['status']['status_str']=='error':
                return self.send({'state':'error'})
            q=call('/queue')
            for state in ['running','pending']:
                if any(i[1]==job for i in q['queue_'+state]):
                    return self.send({'state':state})
            self.send({'state':'missing'})
        except (KeyError,ValueError,AttributeError,TypeError):
            self.send({'error':'请检查提示词和画幅设置。'},400)
        except OSError:
            self.send({'error':'无法调用本机 H3，请检查 ComfyUI 的队列和模型文件。'},502)


_adapter=None
def start():
    global _adapter
    with LOCK:
        if _adapter is not None:return
        try:
            _adapter=ThreadingHTTPServer(('127.0.0.1',18908),Handler)
        except OSError as exc:
            if getattr(exc,'winerror',0)==10048:return
            raise
        threading.Thread(target=_adapter.serve_forever,daemon=True).start()

def handle(d,origin):
    if d.get('op')!='status':return {'error':'请使用新版 H3 任务接口'}
    try:
        start()
        with socket.socket() as sock:
            sock.settimeout(.5)
            return {'bridge':True,'comfy':sock.connect_ex(('127.0.0.1',8188))==0,
                    'installed':(ROOT/'ComfyUI_windows_portable/python_embeded/python.exe').is_file()}
    except OSError:return {'error':'无法启动本地视频转接服务，请检查 18908 端口。'}

if __name__=='__main__':
    start()
    if _adapter:threading.Event().wait()
