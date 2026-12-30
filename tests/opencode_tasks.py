"""Run the actual Windows CLI against a local OpenAI fixture. No external model calls."""
import json, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import member_tasks as tasks
import providers

class API(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        body=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert body['model']=='test-member'
        assert {t['function']['name'] for t in body['tools']}=={'hexian_list','hexian_read'}
        last=body['messages'][-1]
        if last['role']=='tool':
            assert 'sample-file-content' in last['content']
            message={'content':'读取成功'}
        else:
            message=dict(tool_calls=[dict(id='x',type='function',function=dict(
                name='hexian_read',arguments=json.dumps(dict(path='sample.txt'))))])
        data=json.dumps(dict(choices=[dict(message=message)])).encode()
        self.send_response(200)
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

with tempfile.TemporaryDirectory() as tmp, ThreadingHTTPServer(('127.0.0.1',0),API) as api:
    root=Path(tmp)
    (root/'sample.txt').write_text('sample-file-content')
    providers.DB=root/'api.json'
    providers.DB.write_text(json.dumps([dict(id=1000,name='Demo',url=f'http://127.0.0.1:{api.server_port}',model='test-member')]))
    threading.Thread(target=api.serve_forever,daemon=True).start()
    run=tasks.Run('test',root,'read-only','查看文本',1000,None)
    run.engine='opencode'
    approvals=[]
    run.approve=lambda reason,detail: approvals.append(detail)
    run.run()
    assert not run.error and '读取成功' in run.answer and approvals==[str(root/'sample.txt')],run.state()
    api.shutdown()
    def deny(*args): raise tasks.Halt('拒绝')
    for engine in ('opencode','legacy'):
        run=tasks.Run('test',root,'workspace-write','test',1,lambda *a,**kw:json.dumps(dict(action='write',path='blocked.txt',content='blocked')))
        run.approve=deny
        run.engine=engine
        run.run()
        assert '拒绝' in run.error and not (root/'blocked.txt').exists(),run.state()
    print('OpenCode native read, permission filtering and rejection OK')
