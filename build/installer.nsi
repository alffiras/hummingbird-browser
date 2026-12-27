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
SetCompressor lzma ; file by file, straight into its place: /SOLID writes everything to the disk twice, and nobody could see how far it is
SetCompressorDictSize 64
!addplugindir /x86-unicode "setup/bin"
ReserveFile /plugin hummingbird-setup.dll
ManifestDPIAware true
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
!insertmacro MUI_PAGE_INSTFILES ; only seen when our own window (setup/setup.c) can't be drawn
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Var Open ; "0" when the browser was open: what taskkill says once it found one

!macro CloseApp
  nsExec::Exec 'taskkill /IM "${EXE}"' ; ask it to close first, so it can save
  Pop $Open
  nsExec::Exec 'taskkill /IM "${OLD}.exe"'
  Sleep 1200
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  nsExec::Exec 'taskkill /F /IM "${OLD}.exe"'
  Sleep 400
!macroend

Var Ours ; 1 while our own window shows
Var Loud ; 1 when a person opened this file, 0 when the browser updates itself

Function .onInit ; two at once would trip over each other
  System::Call 'kernel32::CreateMutex(p 0, i 0, t "HummingbirdBrowserSetup") p .r1 ?e'
  Pop $0
  StrCmp $0 183 0 +2
    Abort
  StrCpy $Ours 0
  StrCpy $Loud 0
  IfSilent quiet
  StrCpy $Loud 1
  StrCpy $1 0
  IfFileExists "$INSTDIR\${EXE}" 0 +2
    StrCpy $1 1
  hummingbird-setup::show /NOUNLOAD "$INSTDIR.new" "${BYTES}" "$1"
  Pop $Ours
  StrCmp $Ours 1 0 quiet
    SetSilent silent ; so NSIS keeps its own window to itself
  quiet:
FunctionEnd

; The new files are unpacked beside the old ones first, and the two folders then change places. The browser is closed only
; for that moment, and a PC that is switched off halfway still has a whole browser.
Section
  StrCpy $2 0 ; what went wrong: 0 the disk, 1 a browser that won't close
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
  StrCpy $2 1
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
    StrCmp $Ours 1 0 open
    IfFileExists "$INSTDIR\${EXE}" 0 +2
      Exec '"$INSTDIR\${EXE}"'
    hummingbird-setup::fail /NOUNLOAD $2
    hummingbird-setup::wait
    Goto done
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
  StrCmp $Loud 1 loud
  StrCmp $Open 0 again ; closed for the update and opened again while this one was still unpacking: it must not vanish from under the person
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/RUN" $1
  IfErrors done
  again:
  Exec '"$INSTDIR\${EXE}" --quiet'
  Goto done
  loud:
  StrCmp $Ours 1 0 plain
  hummingbird-setup::done /NOUNLOAD
  Exec '"$INSTDIR\${EXE}" --arrive' ; it says where its circle is, and the icon flies there
  hummingbird-setup::wait
  Goto done
  plain:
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
