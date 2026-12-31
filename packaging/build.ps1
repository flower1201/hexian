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
    Copy-Item package.json,ollama-snapshot.json,web_login.cjs,chatgpt_web.cjs,gemini_web.cjs,index.html,catalog.json,hexian.ico,webbridge.cjs,ClawChat-LICENSE.txt,README.md $app
    Copy-Item H3-workflow "$app\H3-workflow" -Recurse
    New-Item -ItemType Directory "$app\bin" | Out-Null
    if ((Get-AuthenticodeSignature tools-local\node.exe).Status -ne 'Valid') {throw 'Missing signed Node.js runtime in tools-local'}
    Copy-Item tools-local\node.exe,tools-local\Node-LICENSE.txt "$app\bin"
    $oc='tools-local\oc\node_modules\opencode-windows-x64\bin\opencode.exe'
    if (!(Test-Path $oc)) {
        npm install --prefix tools-local/oc --ignore-scripts --no-audit --no-fund --save-exact opencode-windows-x64@1.19.6
        if ($LASTEXITCODE) {throw 'OpenCode install failed'}
    }
    if ((Get-FileHash $oc -Algorithm SHA256).Hash -ne '9A735720499BFAED8FC62DB6F45123AEBFF929F33AF885038068E8068DA51CF5') {throw 'Unexpected OpenCode binary'}
    Copy-Item $oc,OpenCode-LICENSE.txt "$app\bin"
    $licenses=New-Item -ItemType Directory "$app\licenses" -Force
    Get-ChildItem .venv\Lib\site-packages -Directory -Filter '*.dist-info' | Where-Object { $_.Name -match '^(requests|certifi|urllib3|charset_normalizer|idna|lxml|psutil)-' } | ForEach-Object {
        $dest=New-Item -ItemType Directory (Join-Path $licenses.FullName $_.BaseName) -Force
        Get-ChildItem $_.FullName -Recurse -File | Where-Object { $_.Name -match 'LICENSE|COPYING|NOTICE|COPYRIGHT' } | Copy-Item -Destination $dest.FullName
    }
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
    $version=(Get-Content package.json -Raw | ConvertFrom-Json).version
    if ($version -notmatch '^\d+\.\d+\.\d+$') {throw 'Invalid release version'}
    & $MakeNSIS /V2 "/DVERSION=$version" packaging\setup.nsi
    if ($LASTEXITCODE) {throw 'NSIS failed'}
    $file=Get-Item "release\Hexian-Setup-$version-Windows-x64.exe"
    (Get-FileHash $file.FullName -Algorithm SHA256).Hash.ToLower()+'  '+$file.Name | Set-Content release\SHA256SUMS.txt -Encoding ascii
} finally { Pop-Location }
