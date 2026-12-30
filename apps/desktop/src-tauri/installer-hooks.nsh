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
  ; Windows keeps showing the old icon after an update until it is told to reload icons.
  !insertmacro UPDATEFILEASSOC
!macroend
