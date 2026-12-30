import tempfile, unittest, json, ssl
from unittest.mock import patch
from pathlib import Path
from io import BytesIO
import h3, webbridge as w, providers as api

class Connections(unittest.TestCase):
    def test_video_local_only(self):
        for target,ok in [('http://127.0.0.1:8188/view?filename=v.mp4',True),
                          ('/test.mp4',True),('file:///C:/private.mp4',False),
                          ('https://example.org/video.mp4',False)]:
            with patch.object(h3.client,'open',return_value=BytesIO(json.dumps({'url':target}).encode())) as call:
                result=h3.handle({'op':'generate','prompt':'test'},'http://127.0.0.1:18906')
                self.assertEqual('url' in result,ok)
                self.assertEqual(call.call_args.args[0].get_header('Origin'),'http://127.0.0.1:18906')

    def test_unavailable_model_and_auth_failure(self):
        with tempfile.TemporaryDirectory() as tmp,patch.object(w,'store',Path(tmp)/'ids'),\
             patch.object(w,'metadata',Path(tmp)/'meta'),patch.object(w,'status',{}),patch.object(w,'invoke') as invoke:
            w.save(w.store,[6,7])
            w.save(w.metadata,{'7':{'model':['available']}})
            with self.assertRaisesRegex(ValueError,'未发送'):
                w.ask(807,[],'',selection={'807':{'model':'missing'}})
            invoke.assert_not_called()
            invoke.side_effect=ValueError('HTTP 403')
            with self.assertRaises(ValueError):w.ask(807,[],'')
            self.assertEqual(w.enabled(),[6])

    def test_https(self):
        with patch.object(api.req,'build_opener') as build:
            build.return_value.open.side_effect=api.req.URLError(ssl.SSLCertVerificationError())
            with self.assertRaisesRegex(ValueError,'证书验证失败'):
                api.request({'url':'https://example.org'},listing=True)
            ctx=build.call_args.args[-1]._context
            self.assertTrue(ctx.check_hostname)
            self.assertEqual(ctx.verify_mode,ssl.CERT_REQUIRED)

if __name__=='__main__':unittest.main()
