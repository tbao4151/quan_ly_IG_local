$ErrorActionPreference = 'Stop'
# The backend is the direct parent. Never accept process identifiers over HTTP.
$backend = (Get-CimInstance Win32_Process -Filter "ProcessId=$PID").ParentProcessId
$profile = Join-Path $env:LOCALAPPDATA 'FlowerCRM\browser-profile'
$browsers = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe' and ParentProcessId=$backend" | Where-Object {
    $_.CommandLine -and $_.CommandLine.Contains("--user-data-dir=$profile") -and
    $_.CommandLine.Contains('--profile-directory=Default') -and $_.CommandLine.Contains('--remote-debugging-pipe') -and
    $_.CommandLine -notmatch '--(type=|no-sandbox|disable-web-security|ignore-certificate-errors)'
})
if ($browsers.Count -ne 1) { throw 'No unique Agent' }
$browser = $browsers[0]
$paths = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA) | Where-Object { $_ } | ForEach-Object {
    Join-Path $_ 'Google\Chrome\Application\chrome.exe'
}
if ($browser.ExecutablePath -notin $paths) { throw 'Unexpected browser' }
Add-Type -Path @((Join-Path $PSScriptRoot 'Windows.cs'), (Join-Path $PSScriptRoot 'Dock.cs')) -ReferencedAssemblies 'System.Windows.Forms','System.dll','System.Core.dll'
[Dock]::Run([int]$browser.ProcessId, $browser.ExecutablePath)
