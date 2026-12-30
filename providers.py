import ssl,ctypes as c,json,base64,threading,urllib.request as req,urllib.parse as parse
from pathlib import Path
from paths import data
DB=data/'providers.json'
lock=threading.Lock()
class Blob(c.Structure):
    _fields_=[('size',c.c_uint32),('data',c.c_void_p)]
def crypt(value,encrypt):
    raw=value.encode() if encrypt else base64.b64decode(value)
    buf=c.create_string_buffer(raw)
    src=Blob(len(raw),c.addressof(buf));dest=Blob()
    fn=c.windll.crypt32.CryptProtectData if encrypt else c.windll.crypt32.CryptUnprotectData
    if not fn(c.byref(src),None,None,None,None,1,c.byref(dest)):raise ValueError('无法访问本机密钥，请重新填写')
    try:
        out=c.string_at(dest.data,dest.size)
        return base64.b64encode(out).decode() if encrypt else out.decode()
    finally:c.windll.kernel32.LocalFree(c.c_void_p(dest.data))
def load():
    return json.loads(DB.read_bytes()) if DB.exists() else []
def public(rows):
    return [{k:v for k,v in x.items() if k!='secret'}|{'hasKey':bool(x.get('secret'))} for x in rows]
class NoRedirect(req.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
def request(x,history=None,listing=False,role='',agent=False,tools=None):
    root=x['url']
    key=crypt(x['secret'],False) if x.get('secret') else ''
    headers={'Content-Type':'application/json','Accept':'application/json'}
    if key:headers['Authorization']='Bearer '+key
    body=None
    if not listing:
        messages=[{'role':'user','content':'Reply OK only.'}] if history is None else [{'role':'system','content':role+'你是群聊成员 '+x['name']+'。只代表自己回答最后的问题。'},{'role':'user','content':json.dumps(history[-24:],ensure_ascii=False)[-12000:]}]
        if agent:messages=[{'role':'user','content':role}]
        payload=dict(model=x['model'],messages=messages,stream=False)
        if tools:payload.update(messages=history,tools=tools,parallel_tool_calls=False)
        body=json.dumps(payload).encode()
    url=root+('/models' if listing else '/chat/completions')
    try:
        handlers=[NoRedirect()]
        if root.startswith('https://'):
            try:context=ssl.create_default_context()
            except ssl.SSLError:
                import certifi
                context=ssl.create_default_context(cafile=certifi.where())
            # Retain platform trust and verification, with an optional user-managed CA bundle.
            ca=DB.parent/'trusted-ca.pem'
            if ca.is_file():context.load_verify_locations(cafile=str(ca))
            handlers.append(req.HTTPSHandler(context=context))
        with req.build_opener(*handlers).open(req.Request(url,data=body,headers=headers),timeout=30 if history is None else 180) as res:
            data=json.loads(res.read(8000000))
        if listing:return [v['id'] for v in data['data'] if isinstance(v.get('id'),str)][:1000]
        if tools:return data['choices'][0]['message']
        text=data['choices'][0]['message']['content']
        if not isinstance(text,str) or not text.strip():raise KeyError()
        return text.strip()
    except req.HTTPError as e:
        raise ValueError('HTTP '+str(e.code)+' · '+{401:'请检查密钥',403:'访问被拒绝',404:'检查接口地址和模型 ID',429:'限流或额度不足'}.get(e.code,'服务商拒绝请求，请检查配置'))
    except (KeyError,IndexError,TypeError,ValueError,AttributeError):raise ValueError('响应格式不符合 OpenAI 兼容接口')
    except req.URLError as e:
        if isinstance(e.reason,ssl.SSLCertVerificationError):
            raise ValueError('证书验证失败，请检查域名、系统时间及 Windows 受信任根证书')
        raise ValueError('连接失败，请检查服务地址和网络')
    except Exception:raise ValueError('连接失败，请检查地址、网络和证书')
def handle(d):
    op=d.get('op','list')
    with lock:
        rows=load()
        if op=='list':return {'items':public(rows)}
        old=next((x for x in rows if x['id']==d.get('id')),None)
        if d.get('id') and not old:raise ValueError('找不到配置，请刷新')
        if op=='delete' and old:
            old.update(secret='',deleted=True)
        else:
            url=d['url'].strip().rstrip('/').removesuffix('/chat/completions')
            u=parse.urlsplit(url)
            local=u.hostname in ('127.0.0.1','localhost','::1')
            if not u.hostname or u.username!=None or u.query or u.fragment or '\\' in url or (u.scheme!='https' and not(local and u.scheme=='http')):raise ValueError('请输入 HTTPS 地址，本机地址可用 HTTP')
            if local and u.port in (18906,18907):raise ValueError('不能连接群聊自身')
            key=d.get('key','').strip()
            secret=crypt(key,True) if key else ''
            if old and not key and not d.get('clear') and old['secret']:
                if old['url']!=url:raise ValueError('地址已变更，请重新填写密钥或勾选清除')
                secret=old['secret']
            x=dict(id=old['id'] if old else 1000+len(rows),url=url,secret=secret,name=d['name'].strip()[:64],model=d['model'].strip()[:256])
            if not local and not secret:raise ValueError('请输入 API 密钥')
            if op not in ('models','batch') and not x['model']:raise ValueError('请输入模型 ID')
            if op=='batch':
                chosen=list(dict.fromkeys(m.strip() for m in d['models'] if m.strip()))
                if not chosen or len(chosen)>1000:raise ValueError('请选择 1 至 1000 个模型')
                ids=[]
                for model in chosen:
                    if len(model)>256:raise ValueError('模型 ID 太长')
                    match=next((v for v in rows if not v.get('deleted') and v['url']==url and v['model']==model and (not v['secret'] and not secret or v['secret'] and secret and crypt(v['secret'],False)==crypt(secret,False))),None)
                    if not match:
                        match=dict(x,id=1000+len(rows),name=(x['name']+' · ' if x['name'] else '')+model,model=model)
                        rows.append(match)
                    ids.append(match['id'])
            elif op=='save':
                if not x['name']:x['name']=x['model']
                if old:old.update(x)
                else:rows.append(x)
            elif op not in ('models','test'):raise ValueError('未知操作')
        if op in ('save','delete','batch'):
            if len(rows)>49000:raise ValueError('API 模型数量已达上限')
            tmp=DB.with_suffix('.tmp')
            tmp.write_text(json.dumps(rows,ensure_ascii=False),encoding='utf8');tmp.replace(DB)
            return {'items':public(rows),'ids':ids if op=='batch' else []}
    if op=='models':return {'models':request(x,listing=True)}
    request(x)
    return {'ok':True}
def ask(i,h,role='',agent=False,tools=None):
    with lock:x=next((x for x in load() if x['id']==i and not x.get('deleted')),None)
    if not x:raise ValueError('此 API 配置已移除，请在群设置中移除该成员')
    return request(x,h,role=role,agent=agent,tools=tools)
