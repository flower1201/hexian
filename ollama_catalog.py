"""Ollama library metadata only. No weights are fetched during discovery."""
import json,re,threading,time,os
from concurrent.futures import ThreadPoolExecutor,as_completed
from pathlib import Path
import requests
from lxml import html
from paths import data,root
cache=data/'ollama-catalog-cache.json'
lock=threading.RLock()
progress={}
try: library=json.loads((cache if cache.exists() else root/'ollama-snapshot.json').read_bytes())
except (OSError,ValueError):library={}
def page(suffix):
    r=requests.get('https://ollama.com/library'+suffix,timeout=(6,18))
    r.raise_for_status()
    return html.fromstring(r.content)
def tags(name):
    t=page('/'+name+'/tags')
    result={}
    for a in t.xpath('//a[starts-with(@href,"/library/") and contains(@href,":")]'):
        model=a.get('href')[9:]
        if not model.startswith(name+':') or not re.fullmatch(r'[\w.-]+:[\w.-]+',model):continue
        if 'cloud' in model.split(':')[1]:continue
        text=' '.join(a.getparent().getparent().text_content().split())
        if not text.startswith(model+' '):continue
        sizes=[float(n)*1000**'KMGT'.index(u)*1000 for n,u in re.findall(r'([\d.]+)\s*([KMGT])B\b',text[len(model):])]
        if sizes:result[model]=int(max(sizes))
    if not t.xpath('//a[starts-with(@href,"/library/")]'):raise ValueError()
    return result
def sync():
    global library
    try:
        t=page('')
        families={}
        for a in t.xpath('//a[starts-with(@href,"/library/")]'):
            name=a.get('href')[9:]
            if not re.fullmatch(r'[\w.-]+',name):continue
            labels=[x.text_content().strip() for x in a.xpath('.//span[contains(@class,"inline-flex")]')]
            families[name]={'caps':[x for x in labels if x in ('vision','embedding','tools','thinking','audio','decision')],'tags':library.get(name,{}).get('tags',{})}
        if not families:raise ValueError()
        with lock:
            library=families
            progress.update(total=len(families),done=0,failed=0)
        with ThreadPoolExecutor(max_workers=4) as pool:
            jobs={pool.submit(tags,n):n for n in families}
            for job in as_completed(jobs):
                with lock:
                    try:
                        try:found=job.result()
                        except requests.RequestException:found=tags(jobs[job])
                        if found or not families[jobs[job]]['tags']:families[jobs[job]]['tags']=found
                        else:progress['failed']+=1
                    except Exception:progress['failed']+=1
                    progress['done']+=1
                    if progress['done']%20==0:save()
        with lock:save()
    except Exception as e:
        with lock:progress['error']='同步失败，显示本地缓存。请检查网络后重试。'+type(e).__name__
    finally:
        with lock:progress['busy']=False
def save():
    tmp=cache.with_suffix('.new')
    tmp.write_text(json.dumps(library,ensure_ascii=False),encoding='utf8')
    tmp.replace(cache)
def start(force=False):
    with lock:
        if progress.get('busy'):return
        if not force and library:return
        progress.clear()
        progress.update(busy=True)
        threading.Thread(target=sync,daemon=True).start()
