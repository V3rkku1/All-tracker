; Per-user installer (no admin prompt). Build: makensis /DVERSION=x.y.z /DEXE=path\to\all-tracker.exe setup.nsi
; Skipped: MUI2 wizard pages, file associations, custom branding.
Unicode true
!ifndef VERSION
  !define VERSION "0.0.0"
!endif
!ifndef EXE
  !define EXE "..\desktop\target\release\all-tracker.exe"
!endif
!ifndef ICON
  !define ICON "..\desktop\icon.ico"
!endif
!define NAME "All Tracker"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\AllTracker"

Name "${NAME}"
OutFile "AllTracker-${VERSION}-setup.exe"
InstallDir "$LOCALAPPDATA\Programs\All Tracker"
RequestExecutionLevel user
Icon "${ICON}"
UninstallIcon "${ICON}"
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "FileDescription" "${NAME} setup"
VIAddVersionKey "LegalCopyright" "All Tracker"

Page directory
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Section
  ; The updater starts us with /S and exits; give it a moment to release the exe.
  IfSilent 0 +2
    Sleep 1500
  SetOutPath "$INSTDIR"
  File "/oname=all-tracker.exe" "${EXE}"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\all-tracker.exe"
  IfSilent +2
    CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\all-tracker.exe"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "All Tracker"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\all-tracker.exe"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKCU "${UNKEY}" "QuietUninstallString" '"$INSTDIR\uninstall.exe" /S'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
SectionEnd

Function .onInstSuccess
  ; Relaunch after silent updates; normal installs launch from the finish click.
  IfSilent 0 +2
    Exec '"$INSTDIR\all-tracker.exe"'
FunctionEnd

Section "Uninstall"
  Delete "$INSTDIR\all-tracker.exe"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${NAME}.lnk"
  Delete "$DESKTOP\${NAME}.lnk"
  DeleteRegKey HKCU "${UNKEY}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "AllTracker"
  DeleteRegKey HKCU "Software\Classes\AppUserModelId\AllTracker"
SectionEnd
