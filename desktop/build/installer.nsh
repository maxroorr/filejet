!macro customInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="FILEJET"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="FILEJET" dir=in action=allow program="$INSTDIR\FILEJET.exe" enable=yes profile=any'
  nsExec::Exec 'netsh advfirewall firewall add rule name="FILEJET" dir=in action=allow protocol=TCP localport=47800-47812 profile=any'
  nsExec::Exec 'netsh advfirewall firewall add rule name="FILEJET" dir=in action=allow protocol=UDP localport=47801 profile=any'
!macroend
!macro customUnInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="FILEJET"'
  DeleteRegKey HKCU "Software\Classes\*\shell\FILEJET"
  DeleteRegKey HKCU "Software\Classes\Directory\shell\FILEJET"
!macroend
