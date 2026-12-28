# Packs files and folders into the zip file that was made for them. The list comes through the input.
$ErrorActionPreference = 'Stop'
$job = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())) | ConvertFrom-Json
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$stream = [IO.File]::Open($job.out, 'Create')
$zip = New-Object IO.Compression.ZipArchive($stream, [IO.Compression.ZipArchiveMode]::Create, $false, [Text.Encoding]::UTF8)
$used = @{}
function Add-One($file, $name) {
  $n = $name; $i = 2
  while ($used.ContainsKey($n.ToLower())) { $n = [IO.Path]::GetFileNameWithoutExtension($name) + " ($i)" + [IO.Path]::GetExtension($name); $i++ }
  $used[$n.ToLower()] = 1
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file, $n)
}
try {
  foreach ($f in $job.files) {
    if ([IO.Directory]::Exists($f)) {
      $base = $f.TrimEnd('\'); $top = [IO.Path]::GetFileName($base)
      foreach ($x in [IO.Directory]::EnumerateFiles($base, '*', 'AllDirectories')) { if ($x -ne $job.out) { Add-One $x ($top + $x.Substring($base.Length).Replace('\', '/')) } }
    } else { Add-One $f ([IO.Path]::GetFileName($f)) }
  }
} finally { $zip.Dispose(); $stream.Dispose() }
