param([ValidateRange(3,600)][int]$Seconds = 15)
$ErrorActionPreference = 'Stop'
Add-Type -Path (Join-Path $PSScriptRoot 'Windows.cs')
[void][CrmWin32]::SetThreadDpiAwarenessContext([intptr](-4))
$instance = Get-Content (Join-Path $env:LOCALAPPDATA 'FlowerCRM\instance.json') -Raw | ConvertFrom-Json
$browser = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe' or Name='powershell.exe'")
$agent = @($browser | Where-Object {
    $_.ParentProcessId -eq $instance.pid -and $_.Name -eq 'chrome.exe' -and
    $_.CommandLine.Contains('FlowerCRM\browser-profile') -and $_.CommandLine.Contains('--remote-debugging-pipe')
})
if ($agent.Count -ne 1) { throw 'Expected one running Agent' }
$root = $agent[0].ProcessId
$pool = @($browser | Where-Object { $_.ProcessId -eq $root -or $_.ParentProcessId -eq $root })
if ($pool | Where-Object { $_.CommandLine -match '--(no-sandbox|disable-web-security|ignore-certificate-errors|disable-site-isolation-trials)' }) {
    throw 'Unsafe flags found'
}
$manager = @($browser | Where-Object {
    $_.ParentProcessId -eq $instance.pid -and $_.Name -eq 'powershell.exe' -and $_.CommandLine.Contains('dock.ps1')
})
$groups = @{ Backend = @($instance.pid); Agent = @($pool.ProcessId); Manager = @($manager.ProcessId) }
$hostWindows = @([CrmWin32]::Chrome(0) | Where-Object { [CrmWin32]::GetProp($_, 'FlowerCRM.App.5173').ToInt64() -gt 0 })
if ($hostWindows.Count -eq 1) {
    $ui = [CrmWin32]::Pid($hostWindows[0])
    # Chrome may share browser, GPU and renderer resources with personal tabs.
    $groups['SharedChrome'] = @($ui) + @(($browser | Where-Object ParentProcessId -eq $ui).ProcessId)
    Write-Output "Host DPI $([CrmWin32]::GetDpiForWindow($hostWindows[0]))"
}
function Get-Sample {
    foreach ($name in $groups.Keys) {
        $ids = @($groups[$name] | Where-Object { $_ })
        if (!$ids.Count) { continue }
        $p = Get-Process -Id $ids -ErrorAction SilentlyContinue
        [pscustomobject]@{
            Group = $name
            Processes = @($p).Count
            MiB = [math]::Round(($p | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 2)
            CpuSeconds = ($p | Measure-Object CPU -Sum).Sum
        }
    }
}
$start = @(Get-Sample)
$clock = [Diagnostics.Stopwatch]::StartNew()
Start-Sleep -Seconds $Seconds
foreach ($end in Get-Sample) {
    $first = $start | Where-Object Group -eq $end.Group
    [pscustomobject]@{
        Group = $end.Group
        Processes = $end.Processes
        StartMiB = $first.MiB
        EndMiB = $end.MiB
        CpuOneCorePercent = if ($first.Processes -eq $end.Processes) {
            [math]::Round(100 * ($end.CpuSeconds - $first.CpuSeconds) / $clock.Elapsed.TotalSeconds, 3)
        }
    }
}
