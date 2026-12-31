"""Windows installer updates. Client requests never supply a URL, digest or command."""
from dataclasses import dataclass
from pathlib import Path
import hashlib
import json
import os
import re
import secrets
import shutil
import subprocess
import tempfile
import threading
import time

import requests
import paths

VERSION = json.loads((paths.root/'package.json').read_bytes())['version']
REPO = 'flower1201/hexian'
API = f'https://api.github.com/repos/{REPO}/releases/latest'
RELEASES = f'https://github.com/{REPO}/releases'
HEADERS = {'User-Agent': 'Hexian-Desktop/'+VERSION, 'Accept-Encoding':'identity'}
BOOT = secrets.token_hex(12)
MAX_SIZE = 1024**3
guard = threading.RLock()
active = 0
candidate = None
state = dict(phase='idle')
busy_phases = ('downloading','backup','installing')


def version(value):
    if not isinstance(value,str) or not re.fullmatch(r'(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}',value):
        raise ValueError('版本格式无效')
    return tuple(map(int,value.split('.')))


@dataclass(frozen=True)
class Release:
    number: str
    name: str
    url: str
    size: int
    digest: str


def parse_release(doc):
    if doc.get('draft') or doc.get('prerelease'):
        return None
    tag = doc['tag_name']
    number = tag.removeprefix('v')
    if tag != 'v'+number or version(number) <= version(VERSION):
        return None
    name = f'Hexian-Setup-{number}-Windows-x64.exe'
    url = f'{RELEASES}/download/{tag}/{name}'
    assets = [a for a in doc['assets'] if a.get('name')==name and a.get('state')=='uploaded']
    if len(assets)!=1:
        raise ValueError('新版安装包尚未就绪，请稍后检查')
    asset = assets[0]
    size = asset['size']
    digest = asset.get('digest') or ''
    if (asset.get('browser_download_url')!=url or type(size)!=int or not 0<size<=MAX_SIZE
            or not re.fullmatch(r'sha256:[0-9a-f]{64}',digest)):
        raise ValueError('无法验证 GitHub 安装包信息，已停止更新')
    return Release(number,name,url,size,digest[7:])


class UpdateSession(requests.Session):
    def send(self, request, **kwargs):
        from urllib.parse import urlsplit
        u = urlsplit(request.url)
        if u.scheme!='https' or u.netloc not in ('api.github.com','github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'):
            raise ValueError('下载地址不属于 GitHub')
        request.headers.pop('Authorization',None)
        return super().send(request,**kwargs)


def check_latest():
    with UpdateSession() as client:
        r=client.get(API,headers=HEADERS,timeout=(5,10))
        r.raise_for_status()
        return parse_release(r.json())


def download(release, folder, report):
    target = folder/release.name
    tmp = folder/'download.part'
    h = hashlib.sha256()
    count = 0
    started = time.monotonic()
    try:
        with UpdateSession() as client, client.get(release.url,headers=HEADERS,stream=True,timeout=(10,35)) as response:
            response.raise_for_status()
            with tmp.open('xb') as f:
                for block in response.iter_content(256*1024):
                    count += len(block)
                    if count>release.size or time.monotonic()-started>1800:
                        raise ValueError('下载大小异常或超时，未安装')
                    f.write(block)
                    h.update(block)
                    report(count*100//release.size)
        if count!=release.size or h.hexdigest()!=release.digest:
            raise ValueError('安装包校验失败，已取消更新')
        tmp.replace(target)
        return target
    finally:
        tmp.unlink(missing_ok=True)


def backup(data, destination):
    destination.mkdir(parents=True,exist_ok=False)
    for f in data.iterdir():
        if f.is_file() and not f.is_symlink() and f.suffix.lower() in ('.json','.pem','.txt'):
            shutil.copy2(f,destination/f.name)


def snapshot():
    with guard:
        return dict(state,current=VERSION,boot=BOOT,installable=paths.frozen,
                    latest=candidate.number if candidate else None)


def check():
    global candidate
    with guard:
        if state['phase'] in busy_phases or state['phase']=='checking':
            return snapshot()
        state.clear()
        state.update(phase='checking')
    try:
        result = check_latest()
    except Exception as e:
        with guard:
            candidate = None
            state.update(phase='error',message=str(e) if type(e) is ValueError else '无法检查更新，请检查网络或稍后重试')
    else:
        with guard:
            candidate = result
            state.update(phase='available' if result else 'current')
    return snapshot()


def running():
    import local_models,member_tasks,webbridge
    with member_tasks.lock:
        tasks=any(not x.done for x in member_tasks.runs.values())
    return (active or tasks or local_models.job.get('running') or any(x.locked() for x in webbridge.locks)
            or any(i.get('busy') for i in list(webbridge.status.values())))


def set_state(**values):
    with guard:
        state.update(values)


def install(release):
    try:
        base=paths.data.parent/'Updates'
        base.mkdir(parents=True,exist_ok=True)
        folder=Path(tempfile.mkdtemp(prefix=release.number+'-',dir=base))
        if shutil.disk_usage(folder).free < release.size + 750*1024**2:
            raise ValueError('磁盘可用空间不足，请先释放空间')
        target=download(release,folder,lambda pct:set_state(percent=pct))
        set_state(phase='backup')
        backup(paths.data,folder/'Data')
        set_state(phase='installing')
        # NSIS requires /D to be last and unquoted even for paths containing spaces.
        command=subprocess.list2cmdline([str(target),'/S','/HXUPDATE'])+' /D='+str(paths.root)
        proc=subprocess.Popen(command,executable=str(target),
                              cwd=folder,stdin=subprocess.DEVNULL)
        # A successful update closes this process via the installer's service event.
        proc.wait()
        raise ValueError('安装未完成，原版本仍可使用。请关闭其他合弦窗口后重试。')
    except Exception as e:
        set_state(phase='error',message=str(e) if type(e) is ValueError else '更新失败，请检查网络和磁盘空间，或手动下载。')


def start(number):
    with guard:
        if not paths.frozen:
            return {'error':'源码版请手动更新，避免覆盖源码配置。'}
        if not candidate or candidate.number!=number or state['phase']!='available':
            return {'error':'版本状态已变化，请重新检查更新。'}
        if running():
            return {'error':'还有对话、任务、登录或下载正在运行，请稍后再试。'}
        state.update(phase='downloading',percent=0)
        threading.Thread(target=install,args=(candidate,),daemon=True).start()
        return snapshot()
