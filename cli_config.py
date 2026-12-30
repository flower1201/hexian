import json,os,re,shutil
from pathlib import Path
from paths import root,data

config=data/'cli-settings.json'
def settings(i):
    if not config.exists():return {}
    return json.loads(config.read_bytes()).get(str(i),{})

def exe(i):
    name='agy.exe' if i==12 else 'codex.exe'
    custom=settings(i).get('path')
    if custom:return custom
    override=root/name.replace('.exe','-path.txt')
    candidates=[]
    if override.exists():
        path=Path(override.read_text(encoding='utf-8-sig').strip())
        if path.is_absolute():candidates.append(path)
    home=Path.home()
    local=Path(os.environ['LOCALAPPDATA'])
    candidates.append(root/name)
    found=shutil.which(name)
    if found:candidates.append(Path(found))
    candidates.extend([root/'bin'/name,root.parent/'bin'/name,home/'.local/bin'/name,
                       home/'.antigravity/antigravity/bin'/name,local/'Programs'/'Antigravity CLI'/name,
                       local/'HexianCLI/bin'/name])
    if i==11:
        candidates.extend((Path(os.environ['APPDATA'])/'npm/node_modules/@openai/codex').glob('**/x86_64-pc-windows-msvc/codex/codex.exe'))
    return next((str(p) for p in candidates if p.is_file()),'')

def configure(d):
    i=d['i']
    if i not in (11,12):raise ValueError('账号无效')
    name='agy.exe' if i==12 else 'codex.exe'
    if d.get('op')=='save':
        path=d['path'].strip().strip('"')
        proxy=d['proxy'].strip()
        if path and (not re.match(r'^[a-zA-Z]:[\\/]',path) or Path(path).name.lower()!=name or not Path(path).is_file()):
            raise ValueError('请指定本机已安装的 '+name+' 完整路径，或清空自动检测')
        if proxy and (not re.fullmatch(r'https?://(?:127[.]0[.]0[.]1|localhost):[1-9][0-9]{0,4}',proxy) or int(proxy.rsplit(':',1)[1])>65535):
            raise ValueError('请输入本机 HTTP(S) 代理，例如 http://127.0.0.1:8080')
        opts=json.loads(config.read_bytes()) if config.exists() else {}
        opts[str(i)]={'path':path,'proxy':proxy}
        tmp=config.with_suffix('.tmp')
        tmp.write_text(json.dumps(opts),encoding='utf8')
        tmp.replace(config)
    hint=Path('D:/HexianCLI/bin')/name
    return dict(settings(i),detected=exe(i),hint=str(hint) if hint.is_file() else '',name=name)
