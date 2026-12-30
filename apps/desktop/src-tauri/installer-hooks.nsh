!define OLD_UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\DCC"

; Each version has new names for its web files, so an update would keep the old ones forever.
!macro NSIS_HOOK_PREINSTALL
  !insertmacro CheckIfAppIsRunning "$INSTDIR\${MAINBINARYNAME}.exe" "${PRODUCTNAME}"
  RMDir /r "$INSTDIR\agent\apps\web\dist\assets"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  RMDir /r "$INSTDIR\agent"
  RMDir "$INSTDIR"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  !insertmacro REPLACE_OLD_APP

  ; Windows keeps showing the old icon after an update until it is told to reload icons.
  !insertmacro UPDATEFILEASSOC
!macroend

; The app had another name until 0.4.0, and Windows sees the new name as another app.
!macro REPLACE_OLD_APP
  ReadRegStr $R7 HKCU "${OLD_UNINSTALL_KEY}" "UninstallString"
  ${If} $R7 != ""
    ; An update creates no shortcuts, so the new ones follow the old ones.
    ${If} ${FileExists} "$SMPROGRAMS\DCC.lnk"
      CreateShortcut "$SMPROGRAMS\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
      !insertmacro SetLnkAppUserModelId "$SMPROGRAMS\${PRODUCTNAME}.lnk"
    ${EndIf}
    ${If} ${FileExists} "$DESKTOP\DCC.lnk"
      CreateShortcut "$DESKTOP\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
      !insertmacro SetLnkAppUserModelId "$DESKTOP\${PRODUCTNAME}.lnk"
    ${EndIf}

    StrCpy $R7 $R7 -1 1
    ${GetParent} $R7 $R8
    ${If} $R8 == $INSTDIR
      Delete "$INSTDIR\dcc.exe"
      Delete "$SMPROGRAMS\DCC.lnk"
      Delete "$DESKTOP\DCC.lnk"
      DeleteRegKey HKCU "${OLD_UNINSTALL_KEY}"
    ${ElseIf} ${FileExists} "$R7"
      ; "_?=" makes the installer wait for it, but then it can't delete itself.
      ExecWait '"$R7" /S _?=$R8'
      Delete "$R7"
      RMDir /r "$R8\agent"
      RMDir "$R8"
    ${Else}
      DeleteRegKey HKCU "${OLD_UNINSTALL_KEY}"
    ${EndIf}

    DeleteRegKey HKCU "Software\dcc\DCC"
    DeleteRegKey /ifempty HKCU "Software\dcc"
    DeleteRegKey HKCU "Software\Classes\AppUserModelId\dev.dcc.desktop"
  ${EndIf}
!macroend
