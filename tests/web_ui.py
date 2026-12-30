"""Offline account UI smoke test, using independent mock profiles."""
import sys,threading,tempfile,subprocess,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server as s
import webbridge as w
def fake(n,op,d,timeout):
    if op=='probe':return {'choices':{'model':['One','Two']}}
    if op=='ask':return {'text':'model-'+d['choice']['model']}
    time.sleep(.35)
    return {'ok':True}
w.invoke=fake
with tempfile.TemporaryDirectory() as t:
    base=Path(t)
    s.db=base/'rooms.json'
    s.studio.auth=base/'owner.json'
    s.studio.bindings=base/'roles.json'
    s.providers.DB=base/'api.json'
    w.store=base/'accounts.json'
    w.metadata=base/'options.json'
    s.local_models.snapshot=lambda:dict(rows=[])
    with s.ThreadingHTTPServer(('127.0.0.1',0),s.Handler) as http:
        s.host='127.0.0.1:'+str(http.server_port)
        s.url='http://'+s.host
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:subprocess.run(['node','tests/web_ui.cjs',s.url],check=True)
        finally:http.shutdown()
