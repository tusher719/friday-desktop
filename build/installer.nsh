; "Start when the PC starts" goes away with Friday, but stays through an update.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "desktop-assistant"
  ${endIf}
!macroend
