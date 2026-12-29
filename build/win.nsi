Unicode true
SetCompressor /SOLID lzma
Name "1time"
OutFile "..\dist\1time-Windows-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\1time"
RequestExecutionLevel user
!include MUI2.nsh
!include LogicLib.nsh
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\1time.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
; 安装界面跟着系统语言，两种都不是就用英文
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "SimpChinese"
LangString WV2 ${LANG_ENGLISH} "Installing WebView2…"
LangString WV2 ${LANG_SIMPCHINESE} "正在安装 WebView2…"
!define UK "Software\Microsoft\Windows\CurrentVersion\Uninstall\1time"
!define RUN "Software\Microsoft\Windows\CurrentVersion\Run"
!define WV "Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
Section
  nsExec::Exec 'taskkill /IM 1time.exe'
  Sleep 800
  nsExec::Exec 'taskkill /F /IM 1time.exe'
  Sleep 300
  RMDir /r "$INSTDIR" ; 旧版有两百多兆，换新前清掉；时间记录不在这里
  ; 早先叫“在做”：清掉旧的程序、快捷方式和卸载项，开机启动换成新的。时间记录不在这里
  nsExec::Exec 'taskkill /IM Zaizuo.exe'
  Sleep 800
  nsExec::Exec 'taskkill /F /IM Zaizuo.exe'
  Sleep 300
  RMDir /r "$LOCALAPPDATA\Programs\Zaizuo"
  Delete "$SMPROGRAMS\在做.lnk"
  Delete "$DESKTOP\在做.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Zaizuo"
  ReadRegStr $0 HKCU "${RUN}" "Zaizuo"
  ${If} $0 != ""
    WriteRegStr HKCU "${RUN}" "1time" "$INSTDIR\1time.exe"
    DeleteRegValue HKCU "${RUN}" "Zaizuo"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File "..\dist\1time.exe"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  CreateShortcut "$SMPROGRAMS\1time.lnk" "$INSTDIR\1time.exe"
  CreateShortcut "$DESKTOP\1time.lnk" "$INSTDIR\1time.exe"
  WriteRegStr HKCU "${UK}" "DisplayName" "1time"
  WriteRegStr HKCU "${UK}" "DisplayIcon" "$INSTDIR\1time.exe"
  WriteRegStr HKCU "${UK}" "DisplayVersion" "0.7.0"
  WriteRegStr HKCU "${UK}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  ; 界面用系统自带的 WebView2。Win11 和更新过的 Win10 都有，没有才下载
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\${WV}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "Software\${WV}" "pv"
  ${EndIf}
  ${If} $0 == ""
    DetailPrint "$(WV2)"
    nsExec::Exec 'powershell -NoProfile -Command "Invoke-WebRequest https://go.microsoft.com/fwlink/p/?LinkId=2124703 -OutFile $\"$TEMP\wv2.exe$\"; Start-Process $\"$TEMP\wv2.exe$\" -ArgumentList /silent,/install -Wait"'
  ${EndIf}
SectionEnd
; 卸载不删除时间记录
Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM 1time.exe'
  Sleep 300
  Delete "$SMPROGRAMS\1time.lnk"
  Delete "$DESKTOP\1time.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UK}"
  DeleteRegValue HKCU "${RUN}" "1time"
SectionEnd
