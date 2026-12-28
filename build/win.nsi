Unicode true
SetCompressor /SOLID lzma
Name "在做"
OutFile "..\dist\Zaizuo-Windows-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Zaizuo"
RequestExecutionLevel user
Icon "icon.ico"
UninstallIcon "icon.ico"
!include MUI2.nsh
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Zaizuo.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
!define UK "Software\Microsoft\Windows\CurrentVersion\Uninstall\Zaizuo"
Section
  nsExec::Exec 'taskkill /IM Zaizuo.exe'
  Sleep 800
  nsExec::Exec 'taskkill /F /IM Zaizuo.exe'
  SetOutPath "$INSTDIR"
  File /r "..\dist\Zaizuo-win32-x64\*.*"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  CreateShortcut "$SMPROGRAMS\在做.lnk" "$INSTDIR\Zaizuo.exe"
  CreateShortcut "$DESKTOP\在做.lnk" "$INSTDIR\Zaizuo.exe"
  WriteRegStr HKCU "${UK}" "DisplayName" "在做"
  WriteRegStr HKCU "${UK}" "DisplayIcon" "$INSTDIR\Zaizuo.exe"
  WriteRegStr HKCU "${UK}" "DisplayVersion" "0.3.1"
  WriteRegStr HKCU "${UK}" "UninstallString" '"$INSTDIR\uninstall.exe"'
SectionEnd
; 卸载不删除时间记录
Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM Zaizuo.exe'
  Delete "$SMPROGRAMS\在做.lnk"
  Delete "$DESKTOP\在做.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UK}"
SectionEnd
