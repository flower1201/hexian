"""NSIS staging test. Sandbox payload and no registry, shortcuts or real service."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess as sp
import sys

source=Path('packaging/setup.nsi').read_text('utf8')
block=source[source.index('Section\n'):source.index('  CreateShortcut')]
block=block.replace('!insertmacro StopService','Sleep 1').replace('..\\dist\\Hexian','fixture')
block=block.replace('  WriteUninstaller "$Stage\\Uninstall.exe"','')
block=block.replace('  Exec \'"$INSTDIR\\Hexian.exe" --server-only\'','  Sleep 1')
assert 'Exec ' not in block and 'StopService' not in block
with TemporaryDirectory(prefix='合弦 test ') as tmp:
    base=Path(tmp)
    old=base/'Programs'/'Hexian'
    old.mkdir(parents=True)
    (old/'Hexian.exe').write_bytes(b'old')
    data=base/'Hexian'/'Data'
    data.mkdir(parents=True)
    for file in ['rooms.json','providers.json','owner.json','web-options.json']:
        (data/file).write_bytes(b'private fixture')
    new=base/'fixture'
    new.mkdir()
    for file in ['Hexian.exe','index.html','package.json']:
        (new/file).write_bytes(b'new')
    header='Unicode true\n!include "FileFunc.nsh"\nVar UpdateMode\nVar Stage\nVar Prior\nName "Test"\nOutFile "test.exe"\nRequestExecutionLevel user\n'
    header+='InstallDir "'+str(old)+'"\n'
    for fail in [True,False]:
        code=block.replace('Rename "$Stage" "$INSTDIR"','SetErrors') if fail else block
        (base/'test.nsi').write_text(header+code+'SectionEnd\n','utf-8-sig')
        sp.run([str(Path(sys.argv[1]).resolve()),'/V2','/DVERSION=0.6.0','test.nsi'],cwd=base,check=True)
        result=sp.run([base/'test.exe','/S','/HXUPDATE'],cwd=base,timeout=30)
        assert (result.returncode!=0)==fail, result
        assert (old/'Hexian.exe').read_bytes()==(b'old' if fail else b'new')
        assert all(p.read_bytes()==b'private fixture' for p in data.iterdir())
    assert len(list(old.parent.glob('Hexian.previous-*')))==1
    print('NSIS switch, simulated activation failure, rollback and data preservation OK')
