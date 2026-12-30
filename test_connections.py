"""Run with python -m unittest test_connections (Windows, no network)."""
import os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import accounts
import local_models as m

class Connections(unittest.TestCase):
    def test_cli_working_directory(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(accounts,'data',Path(temp)), \
             patch.object(accounts,'settings',return_value={'proxy':'http://localhost:8080'}):
            for i in (11,12):
                opts=accounts.options(i)
                self.assertTrue(opts['cwd'].is_dir())
                self.assertEqual(opts['env']['HTTPS_PROXY'],'http://localhost:8080')
                self.assertIn('127.0.0.1',opts['env']['NO_PROXY'])
                self.assertNotIn('OPENAI_API_KEY',opts['env'])

    def test_tags(self):
        self.assertEqual(m.tag('qwen2.5'),'qwen2.5:latest')
        for tag in ['../bad','https://example.org','x:cloud','x:abc-cloud','']:
            with self.assertRaises(ValueError):m.tag(tag)

    def test_missing_model_never_called(self):
        with patch.object(m,'db',{'folders':[]}),patch.object(m,'installed',return_value={}),patch.object(m,'read') as read:
            with self.assertRaisesRegex(ValueError,'尚未下载'):m.chat(1,[],False)
            read.assert_not_called()

    def test_stable_ids_and_capabilities(self):
        with patch.object(m,'db',dict(names=[],folders=[],last='')),patch.object(m,'save'), \
             patch.object(m,'installed',return_value={'small:latest':{},'embed:latest':{}}) as have, \
             patch.object(m,'cache',{}),patch.object(m,'usable',side_effect=lambda port,name:name.startswith('small')):
            rows=m.snapshot()['rows']
            self.assertTrue(rows[3]['chat'])
            self.assertFalse(rows[4]['chat'])
            have.return_value={'embed:latest':{}}
            self.assertFalse(m.snapshot()['rows'][3]['installed'])
            self.assertEqual(m.name_for(50001),'embed:latest')
            with self.assertRaisesRegex(ValueError,'不支持'):m.chat(50001,[],False)

if __name__=='__main__':unittest.main()
