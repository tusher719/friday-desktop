# Says whether a Chrome-type window is a normal one: prints "normal", "private" or "unknown".
# Looks only at the browser's own toolbar (the profile button), never inside the page.
param([long]$Window)
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$walker = [Windows.Automation.TreeWalker]::RawViewWalker
$queue = New-Object System.Collections.Queue
$queue.Enqueue([Windows.Automation.AutomationElement]::FromHandle([IntPtr]$Window))
$seen = 0
while ($queue.Count -and $seen -lt 400) {
  $el = $queue.Dequeue(); $seen++
  $info = $el.Current
  if ($info.ControlType -eq [Windows.Automation.ControlType]::Document -or $info.ClassName -like 'Chrome_RenderWidgetHost*') { continue }
  if ($info.ClassName -like '*AvatarToolbarButton*') {
    if ($env:SHOW_NAME) { "name: $($info.Name)" }
    if (-not $info.Name) { 'unknown' } elseif ($info.Name -match 'incognito|private|guest|\u0987\u09A8\u0995\u0997\u09A8\u09BF\u099F\u09CB|\u099B\u09A6\u09CD\u09AE\u09AC\u09C7\u09B6\u09C0|\u0985\u09A4\u09BF\u09A5\u09BF') { 'private' } else { 'normal' }
    exit
  }
  $child = $walker.GetFirstChild($el)
  while ($child) { $queue.Enqueue($child); $child = $walker.GetNextSibling($child) }
}
'unknown'
