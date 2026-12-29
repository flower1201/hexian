param([string]$MakeNSIS='makensis.exe')
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $python='.venv\Scripts\python.exe'
    & $python -X utf8 build.py
    if ($LASTEXITCODE) {throw 'HTML build failed'}
    & $python -m PyInstaller --log-level WARN --noconfirm --noupx --windowed --name Hexian --icon hexian.ico server.py
    if ($LASTEXITCODE) {throw 'PyInstaller failed'}
    $app=(Resolve-Path dist\Hexian).Path
    Copy-Item index.html,catalog.json,hexian.ico,webbridge.cjs,ClawChat-LICENSE.txt,README.md $app
    Copy-Item role-source\LICENSE "$app\Roles-LICENSE.txt"
    $base=& $python -c 'import sys; print(sys.base_prefix)'
    Copy-Item "$base\LICENSE.txt" "$app\Python-LICENSE.txt"
    New-Item -ItemType Directory "$app\node_modules",release -Force | Out-Null
    Copy-Item node_modules\playwright-core "$app\node_modules" -Recurse
    $manifest=foreach ($item in Get-ChildItem -LiteralPath $app -Recurse -Force | Sort-Object FullName -Descending) {
        $action=if ($item.PSIsContainer) {'RMDir'} else {'Delete'}
        $action+' "$INSTDIR'+$item.FullName.Substring($app.Length).Replace('$','$$')+'"'
    }
    $manifest | Set-Content build\uninstall-files.nsh -Encoding UTF8
    & $MakeNSIS /V2 packaging\setup.nsi
    if ($LASTEXITCODE) {throw 'NSIS failed'}
    $file=Get-Item release\Hexian-Setup-0.1.0-Windows-x64.exe
    (Get-FileHash $file.FullName -Algorithm SHA256).Hash.ToLower()+'  '+$file.Name | Set-Content release\SHA256SUMS.txt -Encoding ascii
} finally { Pop-Location }
