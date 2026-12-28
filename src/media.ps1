# Controls whatever is playing (Spotify, YouTube in a browser...) through Windows' own media controls.
param([ValidateSet('pause', 'play', 'next', 'previous', 'what')][string]$Action = 'what')
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Result($Operation, [Type]$Type) {
  $task = $asTask.MakeGenericMethod($Type).Invoke($null, @($Operation))
  if (-not $task.Wait(4000)) { throw 'Media control did not answer' }
  $task.Result
}
$managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$songType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
$manager = Wait-Result ($managerType::RequestAsync()) $managerType
$playing = @($manager.GetSessions() | Where-Object { [string]$_.GetPlaybackInfo().PlaybackStatus -eq 'Playing' })
$current = $manager.GetCurrentSession()
$one = if ($playing.Count) { $playing[0] } else { $current }
$out = @{ found = [bool]$one; playing = [bool]$playing.Count; ok = $false; title = ''; artist = '' }
if ($one) {
  switch ($Action) {
    'pause' { foreach ($s in $playing) { if (Wait-Result ($s.TryPauseAsync()) ([bool])) { $out.ok = $true } } }
    'play' { if (-not $playing.Count) { $out.ok = Wait-Result ($one.TryPlayAsync()) ([bool]) } }
    'next' { $out.ok = Wait-Result ($one.TrySkipNextAsync()) ([bool]) }
    'previous' { $out.ok = Wait-Result ($one.TrySkipPreviousAsync()) ([bool]) }
    'what' { $song = Wait-Result ($one.TryGetMediaPropertiesAsync()) $songType; $out.ok = $true; $out.title = [string]$song.Title; $out.artist = [string]$song.Artist }
  }
}
ConvertTo-Json -Compress $out
