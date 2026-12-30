"""Run the merged UI with fake concurrent models and a local H3 queue."""
import json,os,sys,tempfile,time,subprocess,threading,uuid
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server as s, h3
def ask(i,h,task=None,web=None):
    if '请独立核查' in h[-1][1]:
        return json.dumps([dict(target=1,quote='2+2=5',fix='2+2=4',reason='arithmetic')])
    if i==2:time.sleep(2)
    return '2+2=5' if i==1 else 'ok'
with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)
    s.studio.auth=folder/'owner.json'
    s.studio.bindings=folder/'roles.json'
    s.providers.DB=folder/'api.json'
    s.webbridge.store=folder/'web.json'
    s.webbridge.metadata=folder/'options.json'
    s.db=folder/'rooms.json'
    s.db.write_text(json.dumps([dict(title='Room',ids=[1,2,809],log=[])]))
    s.ask=ask
    s.local_models.snapshot=lambda:dict(rows=[dict(id=i,installed=True,chat=True,name=str(i),size=1) for i in (1,2)])
    h3.OUT=folder
    sent=[]
    def fake(path,data=None,timeout=0):
        if path=='/system_stats':return {'devices':[]}
        if path=='/prompt':
            graph=data['prompt']
            sent.append(graph['131']['inputs'])
            key=graph['170']['inputs']['filename_prefix'].split('/')[1]
            (folder/(key+'_00001_.mp4')).write_bytes(b'fixture')
            return {'prompt_id':str(uuid.uuid4())}
        if path.startswith('/history/'):return {path.split('/')[-1]:{'status':{'status_str':'success'}}}
        raise AssertionError(path)
    h3.call=fake
    with s.ThreadingHTTPServer(('127.0.0.1',0),s.Handler) as http:
        s.host='127.0.0.1:'+str(http.server_port)
        s.url='http://'+s.host
        h3.ORIGINS={s.url}
        h3.start()
        assert h3._adapter is not None,'18908 already used'
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:subprocess.run(['node','tests/aligned.cjs',s.url],check=True)
        finally:http.shutdown();h3._adapter.shutdown()
    assert len(sent)==1 and sent[0]['prompt']=='teapot' and sent[0]['width']==224
    print('Review and H3 protocol OK. Video is simulated, no live rendering.')
