# Passive diagnostics. Never print window titles, command lines or local paths.
$ErrorActionPreference = 'Stop'
try {
    Add-Type -Path @((Join-Path $PSScriptRoot 'Windows.cs'), (Join-Path $PSScriptRoot 'Dock.cs')) -ReferencedAssemblies 'System.Windows.Forms','System.dll','System.Core.dll'
    [void][CrmWin32]::SetThreadDpiAwarenessContext([intptr](-4))
    Write-Output '[Flower CRM] Native Windows helper: OK.'
    $path = Join-Path $env:LOCALAPPDATA 'FlowerCRM\instance.json'
    if (!(Test-Path -LiteralPath $path)) { exit 0 }
    $instance = Get-Content -Raw -LiteralPath $path | ConvertFrom-Json
    $chrome = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'")
    $agents = @($chrome | Where-Object {
        $_.ParentProcessId -eq $instance.pid -and $_.CommandLine -and
        $_.CommandLine.Contains('FlowerCRM\browser-profile') -and $_.CommandLine.Contains('--remote-debugging-pipe')
    })
    if ($agents.Count -ne 1) {
        Write-Output '[Flower CRM] Chua xac minh duoc tien trinh Agent.'
        exit 0
    }
    $agentPid = $agents[0].ProcessId
    $processes = @($chrome | Where-Object { $_.ParentProcessId -eq $agentPid -or $_.ProcessId -eq $agentPid })
    if ($processes | Where-Object { !$_.CommandLine -or $_.CommandLine -match '--(no-sandbox|disable-web-security|ignore-certificate-errors|disable-site-isolation-trials)' }) {
        throw 'Unsafe or unreadable Agent launch flags'
    }
    Write-Output "[Flower CRM] Agent flags OK ($($processes.Count) processes)."
    foreach ($w in [CrmWin32]::Chrome($agentPid)) {
        if ([CrmWin32]::Bounds($w).Width -lt 100) { continue }
        $view = [CrmWin32]::Content($w)
        $clip = [CrmWin32]::ClipBounds($w)
        $bounds = [CrmWin32]::Bounds($w)
        $matched = $clip.Height -gt 0 -and $bounds.Left+$clip.Left -eq $view.Left -and
            $bounds.Top+$clip.Top -eq $view.Top -and [Math]::Abs($clip.Width-$view.Width) -le 1 -and
            [Math]::Abs($clip.Height-$view.Height) -le 1
        Write-Output "[Flower CRM] DPI=$([CrmWin32]::GetDpiForWindow($w)) visible=$([CrmWin32]::IsWindowVisible($w)) clipMatchesViewport=$matched."
    }
} catch {
    Write-Output '[LOI] Khong xac minh duoc Windows helper hoac tham so Chrome Agent.'
    exit 1
}
