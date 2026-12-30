Unicode true
!include "MUI2.nsh"
Name "合弦 Hexian"
OutFile "..\release\Hexian-Setup-0.2.0-Windows-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Hexian"
RequestExecutionLevel user
SetCompressor /SOLID lzma
Icon "..\hexian.ico"
UninstallIcon "..\hexian.ico"
VIProductVersion "0.2.0.0"
VIAddVersionKey "ProductName" "合弦 Hexian"
VIAddVersionKey "FileDescription" "合弦 Hexian Windows x64 安装程序"
VIAddVersionKey "FileVersion" "0.2.0"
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
  !insertmacro StopService
  SetOutPath "$INSTDIR"
  File /r "..\dist\Hexian\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\合弦 Hexian.lnk" "$INSTDIR\Hexian.exe"
  CreateDirectory "$SMPROGRAMS\合弦 Hexian"
  CreateShortcut "$SMPROGRAMS\合弦 Hexian\合弦 Hexian.lnk" "$INSTDIR\Hexian.exe"
  CreateShortcut "$SMPROGRAMS\合弦 Hexian\停止合弦服务.lnk" "$INSTDIR\Hexian.exe" "--stop"
  StrCpy $1 "Software\Microsoft\Windows\CurrentVersion\Uninstall\Hexian"
  WriteRegStr HKCU "$1" "DisplayName" "合弦 Hexian"
  WriteRegStr HKCU "$1" "DisplayVersion" "0.2.0"
  WriteRegStr HKCU "$1" "DisplayIcon" "$INSTDIR\Hexian.exe"
  WriteRegStr HKCU "$1" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "$1" "NoModify" 1
  WriteRegDWORD HKCU "$1" "NoRepair" 1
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
