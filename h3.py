"""Optional local H3 bridge. Never accept arbitrary endpoints or local paths."""
import json,socket,urllib.request,urllib.parse,urllib.error
from providers import NoRedirect

api='http://127.0.0.1:18908'
client=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())

def listening(port):
    try:
        with socket.create_connection(('127.0.0.1',port),timeout=.7):return True
    except OSError:return False

def handle(d,origin):
    if d.get('op')=='status':
        return {'bridge':listening(18908),'comfy':listening(8188)}
    prompt=d.get('prompt','').strip()
    if d.get('op')!='generate' or not 0<len(prompt)<=4000:return {'error':'请填写 1 至 4000 字的视频描述'}
    body=json.dumps({'prompt':prompt}).encode()
    request=urllib.request.Request(api+'/h3',body,{'Content-Type':'application/json','Origin':origin})
    try:
        with client.open(request,timeout=1800) as res:
            result=json.loads(res.read(1024*1024))
        if result.get('error'):return {'error':str(result['error'])[:240]}
        link=result.get('video_url') or result.get('url') or result.get('video')
        if isinstance(link,str):
            target=urllib.parse.urlsplit(urllib.parse.urljoin(api+'/',link))
            if target.scheme=='http' and target.netloc in ('127.0.0.1:18908','localhost:18908','127.0.0.1:8188','localhost:8188') and (target.path.lower().endswith('.mp4') or target.path=='/view'):
                return {'url':target.geturl()}
        return {'error':'转接服务已响应，未找到可播放的本地 MP4 链接，请查看 ComfyUI 的输出目录。'}
    except urllib.error.HTTPError as e:return {'error':'视频服务返回 HTTP '+str(e.code)+'，请核对接口和允许的本地来源'}
    except (OSError,ValueError,AttributeError):return {'error':'视频请求未完成，请检查本地 H3 转接服务及 ComfyUI。'}
