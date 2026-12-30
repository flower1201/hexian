import tempfile, unittest, json, ssl
from unittest.mock import patch
from pathlib import Path
from io import BytesIO
import h3, webbridge as w, providers as api

class Connections(unittest.TestCase):
    def test_video_protocol(self):
        with patch.object(h3,'call',return_value={'prompt_id':'test'}) as call:
            for mode,w,h,frames in [('quick',384,224,22),('normal',640,352,107)]:
                job=h3.generate({'text':'test','mode':mode,'shape':'wide'})
                graph=call.call_args.args[1]['prompt']
                self.assertEqual(job['id'],'test')
                self.assertTrue(graph['170']['inputs']['filename_prefix'].endswith(job['key']))
                values=graph['131']['inputs']
                self.assertEqual((values['width'],values['height'],values['length']),(w,h,frames))

    def test_review_quotes(self):
        from group_review import corrections
        record=dict(target=2,quote='2+2=5',fix='2+2=4',reason='arithmetic')
        self.assertEqual(corrections(1,{2:'2+2=5'},json.dumps([record])),[record])
        with self.assertRaises(ValueError):corrections(1,{2:'2+2=4'},json.dumps([record]))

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
