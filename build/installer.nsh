; "PC chalu hole nije ashbe" goes away with Friday, but stays through an update.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "desktop-assistant"
  ${endIf}
!macroend
