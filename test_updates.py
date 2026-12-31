import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
import updates as u


def release(v='0.10.0'):
    name=f'Hexian-Setup-{v}-Windows-x64.exe'
    asset=dict(name=name,state='uploaded',size=4,digest='sha256:'+hashlib.sha256(b'test').hexdigest(),
               browser_download_url=f'{u.RELEASES}/download/v{v}/{name}')
    return dict(tag_name='v'+v,assets=[asset])


class Updates(unittest.TestCase):
    def setUp(self):
        self.version=patch.object(u,'VERSION','0.6.0')
        self.version.start()
        self.addCleanup(self.version.stop)

    def test_numeric_and_stable(self):
        self.assertEqual(u.parse_release(release()).number,'0.10.0')
        for d in [release('0.6.0'),release('0.5.9'),dict(release(),draft=True),dict(release(),prerelease=True)]:
            self.assertIsNone(u.parse_release(d))

    def test_untrusted_assets(self):
        for bad in [dict(browser_download_url='https://example.com/x'),dict(digest=None),
                    dict(name='other.exe'),dict(size=-1),dict(state='open')]:
            d=release()
            d['assets'][0].update(bad)
            with self.assertRaises(ValueError):u.parse_release(d)

    def test_checksum_and_partial_files(self):
        with tempfile.TemporaryDirectory() as tmp,patch.object(u,'UpdateSession') as client:
            response=client.return_value.__enter__.return_value.get.return_value.__enter__.return_value
            package=u.parse_release(release())
            for payload in [b'bad!',b'longer',b'']:
                response.iter_content.return_value=[payload]
                with self.assertRaises(ValueError):u.download(package,Path(tmp),lambda _:None)
                self.assertEqual(list(Path(tmp).iterdir()),[])
            response.iter_content.return_value=[b'te',b'st']
            self.assertEqual(u.download(package,Path(tmp),lambda _:None).read_bytes(),b'test')

    def test_busy_and_stale(self):
        with patch.object(u.paths,'frozen',True),patch.object(u,'candidate',u.parse_release(release())),\
             patch.object(u,'state',dict(phase='available')),patch.object(u,'active',1):
            self.assertIn('error',u.start('0.10.0'))
            self.assertIn('error',u.start('0.9.0'))

    def test_no_launch_without_verified_download(self):
        with tempfile.TemporaryDirectory() as tmp,patch.object(u.paths,'data',Path(tmp)/'Data'),\
             patch.object(u,'state',{}),patch.object(u,'download',side_effect=ValueError('invalid')),\
             patch.object(u.subprocess,'Popen') as launch:
            u.install(u.parse_release(release()))
            launch.assert_not_called()
            self.assertEqual(u.state['phase'],'error')

    def test_backup_before_launch(self):
        with tempfile.TemporaryDirectory() as tmp,patch.object(u.paths,'data',Path(tmp)/'Data'),\
             patch.object(u,'state',{}),patch.object(u,'download',side_effect=lambda r,d,f:d/r.name),\
             patch.object(u.subprocess,'Popen') as launch:
            u.paths.data.mkdir()
            names=['rooms.json','providers.json','ollama-library.json','web-accounts.json','roles.json','owner.json']
            for name in names:(u.paths.data/name).write_text('original')
            def verify(cmd,**kwargs):
                self.assertIn('/HXUPDATE',cmd)
                for name in names:
                    self.assertEqual((kwargs['cwd']/'Data'/name).read_text(),'original')
                    self.assertEqual((u.paths.data/name).read_text(),'original')
                return MagicMock()
            launch.side_effect=verify
            u.install(u.parse_release(release()))
            launch.assert_called_once()
            self.assertIn('原版本',u.state['message'])
