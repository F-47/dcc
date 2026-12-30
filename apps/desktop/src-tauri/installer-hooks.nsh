!define OLD_UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\DCC"

!macro NSIS_HOOK_POSTINSTALL
  !insertmacro REPLACE_DCC

  ; Windows keeps showing the old icon after an update until it is told to reload icons.
  !insertmacro UPDATEFILEASSOC
!macroend

; Until 0.4.0 the app was called DCC, and Windows sees the new name as another app.
!macro REPLACE_DCC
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
