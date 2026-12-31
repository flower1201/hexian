Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
Var UpdateMode
Var Stage
Var Prior
Name "合弦 Hexian"
OutFile "..\release\Hexian-Setup-${VERSION}-Windows-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Hexian"
RequestExecutionLevel user
SetCompressor /SOLID lzma
Icon "..\hexian.ico"
UninstallIcon "..\hexian.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "合弦 Hexian"
VIAddVersionKey "FileDescription" "合弦 Hexian Windows x64 安装程序"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Hexian contributors"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Hexian.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "..\ClawChat-LICENSE.txt"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

!macro StopService
  System::Call 'kernel32::OpenEventW(i 2, i 0, w "Local\HexianServer18907") p .r0'
  IntCmp $0 0 +4
  System::Call 'kernel32::SetEvent(p r0)'
  System::Call 'kernel32::CloseHandle(p r0)'
  Sleep 1500
!macroend

Section
  StrCpy $UpdateMode 0
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/HXUPDATE" $1
  IfErrors normal
  IfSilent 0 normal
  StrCpy $UpdateMode 1
  System::Call 'kernel32::GetTickCount() i .r2'
  StrCpy $Stage "$INSTDIR.next-$2"
  StrCpy $Prior "$INSTDIR.previous-${VERSION}-$2"
  IfFileExists "$INSTDIR\Hexian.exe" 0 preparation_failed
  IfFileExists "$Stage\*.*" preparation_failed
  IfFileExists "$Prior\*.*" preparation_failed
  Goto unpack
normal:
  !insertmacro StopService
  StrCpy $Stage "$INSTDIR"
unpack:
  ClearErrors
  SetOutPath "$Stage"
  File /r "..\dist\Hexian\*.*"
  WriteUninstaller "$Stage\Uninstall.exe"
  IfErrors preparation_failed
  IfFileExists "$Stage\Hexian.exe" 0 preparation_failed
  IfFileExists "$Stage\index.html" 0 preparation_failed
  IfFileExists "$Stage\package.json" 0 preparation_failed
  StrCmp $UpdateMode 1 0 register
  SetOutPath "$TEMP"
  !insertmacro StopService
  StrCpy $2 30
try_move:
  ClearErrors
  Rename "$INSTDIR" "$Prior"
  IfErrors 0 activate
  Sleep 300
  IntOp $2 $2 - 1
  IntCmp $2 0 restart_old try_move try_move
activate:
  ClearErrors
  Rename "$Stage" "$INSTDIR"
  IfErrors 0 register
  Rename "$Prior" "$INSTDIR"
restart_old:
  Exec '"$INSTDIR\Hexian.exe" --server-only'
preparation_failed:
  SetErrorLevel 1
  Abort
register:
  SetOutPath "$INSTDIR"
  CreateShortcut "$DESKTOP\合弦 Hexian.lnk" "$INSTDIR\Hexian.exe"
  CreateDirectory "$SMPROGRAMS\合弦 Hexian"
  CreateShortcut "$SMPROGRAMS\合弦 Hexian\合弦 Hexian.lnk" "$INSTDIR\Hexian.exe"
  CreateShortcut "$SMPROGRAMS\合弦 Hexian\停止合弦服务.lnk" "$INSTDIR\Hexian.exe" "--stop"
  StrCpy $1 "Software\Microsoft\Windows\CurrentVersion\Uninstall\Hexian"
  WriteRegStr HKCU "$1" "DisplayName" "合弦 Hexian"
  WriteRegStr HKCU "$1" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "$1" "DisplayIcon" "$INSTDIR\Hexian.exe"
  WriteRegStr HKCU "$1" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "$1" "NoModify" 1
  WriteRegDWORD HKCU "$1" "NoRepair" 1
  StrCmp $UpdateMode 1 0 +2
  Exec '"$INSTDIR\Hexian.exe" --server-only'
SectionEnd

Section "Uninstall"
  !insertmacro StopService
  Delete "$DESKTOP\合弦 Hexian.lnk"
  Delete "$SMPROGRAMS\合弦 Hexian\合弦 Hexian.lnk"
  Delete "$SMPROGRAMS\合弦 Hexian\停止合弦服务.lnk"
  RMDir "$SMPROGRAMS\合弦 Hexian"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Hexian"
  !include "..\build\uninstall-files.nsh"
  RMDir "$INSTDIR\empty"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
