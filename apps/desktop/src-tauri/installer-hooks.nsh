; Windows keeps showing the old icon after an update until it is told to reload icons.
!macro NSIS_HOOK_POSTINSTALL
  !insertmacro UPDATEFILEASSOC
!macroend
