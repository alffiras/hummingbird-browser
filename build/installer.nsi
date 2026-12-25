; Installs Hummingbird Browser for the person who runs it, without asking for administrator rights.
Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
!define APP "Hummingbird Browser"
!define EXE "Hummingbird Browser.exe"
!define OLD "Floating Bar" ; its name up to version 1.5
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FloatingBar"
Name "${APP}"
OutFile "${OUT}"
Icon "icon.ico"
UninstallIcon "icon.ico"
InstallDir "$LOCALAPPDATA\Programs\Hummingbird Browser"
RequestExecutionLevel user
SetCompressor /SOLID lzma
AutoCloseWindow true
ShowInstDetails nevershow
ShowUninstDetails nevershow
BrandingText " "
VIProductVersion "${NUMBERS}.0" ; Windows takes only numbers here, so a test version drops its last part
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "${APP} setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Firas"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!macro CloseApp
  nsExec::Exec 'taskkill /IM "${EXE}"' ; ask it to close first, so it can save
  nsExec::Exec 'taskkill /IM "${OLD}.exe"'
  Sleep 1200
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  nsExec::Exec 'taskkill /F /IM "${OLD}.exe"'
  Sleep 400
!macroend

Function .onInit ; two at once would trip over each other
  System::Call 'kernel32::CreateMutex(p 0, i 0, t "HummingbirdBrowserSetup") p .r1 ?e'
  Pop $0
  StrCmp $0 183 0 +2
    Abort
FunctionEnd

; The new files are unpacked beside the old ones first, and the two folders then change places. The browser is closed only
; for that moment, and a PC that is switched off halfway still has a whole browser.
Section
  RMDir /r "$INSTDIR.new"
  SetOutPath "$INSTDIR.new"
  ClearErrors
  File /r "${FROM}/*"
  File "/oname=icon-${VERSION}.ico" "icon.ico" ; a name of its own each time, or Windows keeps showing the picture it remembers
  WriteUninstaller "$INSTDIR.new\Uninstall.exe"
  IfErrors failed
  SetOutPath "$TEMP"
  !insertmacro CloseApp
  RMDir /r "$INSTDIR.old"
  StrCpy $1 0
  IfFileExists "$INSTDIR\${EXE}" move
    RMDir "$INSTDIR"
    Goto place
  move:
    ClearErrors
    Rename "$INSTDIR" "$INSTDIR.old"
    IfErrors 0 place
    IntOp $1 $1 + 1
    IntCmp $1 15 failed
    Sleep 700 ; something still holds a file for a moment
    Goto move
  place:
    ClearErrors
    Rename "$INSTDIR.new" "$INSTDIR"
    IfErrors 0 placed
    Rename "$INSTDIR.old" "$INSTDIR"
  failed:
    RMDir /r "$INSTDIR.new"
    SetErrorLevel 2
    Goto open
  placed:
  RMDir /r "$INSTDIR.old"
  RMDir /r "$LOCALAPPDATA\Programs\${OLD}"
  Delete "$DESKTOP\${OLD}.lnk"
  Delete "$SMPROGRAMS\${OLD}.lnk"
  CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon-${VERSION}.ico"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon-${VERSION}.ico"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  WriteRegStr HKCU "${KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${KEY}" "Publisher" "Firas"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  open: ; a quiet install must not take the screen from what the person is doing, so it opens the bar only when asked, and quietly
  IfSilent 0 loud
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/RUN" $1
  IfErrors done
  Exec '"$INSTDIR\${EXE}" --quiet'
  Goto done
  loud:
  Exec '"$INSTDIR\${EXE}"'
  done:
SectionEnd

; Rooms, notes and sign-ins stay in %APPDATA%\Hummingbird Browser, so installing again brings them back.
Section "Uninstall"
  !insertmacro CloseApp
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$SMPROGRAMS\${APP}.lnk"
  IfFileExists "$INSTDIR\${EXE}" 0 +2
    RMDir /r "$INSTDIR"
  RMDir /r "$INSTDIR.old"
  RMDir /r "$INSTDIR.new"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegKey HKCU "Software\Classes\HummingbirdBrowserURL" ; written when it was made the browser for links
  DeleteRegKey HKCU "Software\Clients\StartMenuInternet\${APP}"
  DeleteRegValue HKCU "Software\RegisteredApplications" "${APP}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.floatingbar.app"
SectionEnd
