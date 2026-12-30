"""After build.py and npm ci: python tests/rooms.py. Uses isolated data and simulated models."""
import json,os,sys,tempfile,threading,subprocess,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server as s

paired=threading.Barrier(2,timeout=20)
def simulate(i,h,task=None):
    if task:
        assert 'reply-1-one' in task and 'reply-2-one' in task and 'reply-3-two' not in task
        if '本次任务操作记录：[]' in task:
            paired.wait()
            return json.dumps(dict(action='write',path='check.txt',content=str(i)))
        return json.dumps(dict(action='finish',text='ok'))
    if i in (1,2):
        paired.wait()
        time.sleep(2.5 if i==1 else .3)
    return 'reply-'+str(i)+'-'+h[-1][1]

with tempfile.TemporaryDirectory() as t:
    d=Path(t)
    s.studio.auth=d/'owner.json'
    s.studio.bindings=d/'roles.json'
    s.providers.DB=d/'providers.json'
    s.webbridge.store=d/'web.json'
    s.db=d/'rooms.json'
    s.db.write_text(json.dumps([dict(title='Alpha',ids=[1,2],log=[]),dict(title='Beta',ids=[3],log=[])]))
    s.local_models.snapshot=lambda:dict(rows=[dict(id=i,installed=True,chat=True) for i in (1,2)])
    s.ask=simulate
    with s.ThreadingHTTPServer(('127.0.0.1',0),s.Handler) as http:
        s.host='127.0.0.1:'+str(http.server_port)
        s.url='http://'+s.host
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:subprocess.run(['node','tests/rooms.cjs',s.url,str(d)],check=True)
        finally:http.shutdown()
    a,b=json.loads(s.db.read_bytes())
    assert a['taskAccess']=='danger-full-access' and 'taskAccess' not in b
    assert [m['text'] for m in b['log']]==['two','reply-3-two']
    assert [m['text'] for m in a['log'][:3]]==['one','reply-2-one','reply-1-one']
    assert len(a['log'])==6 and sum(bool(m['err']) for m in a['log'])==1
    assert (d/'check.txt').read_text() in ('1','2')
    print('Room isolation, concurrent replies, approvals, conflicting edits and persistence OK')
