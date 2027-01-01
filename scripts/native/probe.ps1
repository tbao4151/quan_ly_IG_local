param([Parameter(Mandatory)][ValidatePattern('^[0-9a-f-]{36}$')][string]$Run)
$ErrorActionPreference = 'Stop'
Add-Type -Path (Join-Path $PSScriptRoot 'Windows.cs')
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class EmbedTest {
    [DllImport("user32.dll", SetLastError=true)] public static extern IntPtr SetParent(IntPtr w, IntPtr parent);
    [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr w);
    [DllImport("user32.dll")] public static extern IntPtr GetWindowLongPtrW(IntPtr w, int index);
    [DllImport("user32.dll")] public static extern IntPtr SetWindowLongPtrW(IntPtr w, int index, IntPtr value);
}
'@
[void][Windows]::SetThreadDpiAwarenessContext([intptr](-4))
function Get-TestWindow([string]$Name) {
    $path = Join-Path (Get-Location) ".tmp\window-$Run\$Name"
    $processes = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object {
        $_.CommandLine -and !$_.CommandLine.Contains('--type=') -and $_.CommandLine.Contains("--user-data-dir=$path") -and
        $_.CommandLine.Contains('--remote-debugging-pipe') -and !$_.CommandLine.Contains('--no-sandbox')
    })
    if ($processes.Count -ne 1) { throw 'Cannot verify test browser' }
    $windows = @([Windows]::Chrome($processes[0].ProcessId) | Where-Object { [Windows]::IsWindowVisible($_) })
    if ($windows.Count -ne 1) { throw 'Ambiguous test windows' }
    return $windows[0]
}
$crm = Get-TestWindow 'host'
$ig = Get-TestWindow 'guest'
$guestPid = [Windows]::Pid($ig)
$hostPid = [Windows]::Pid($crm)
$style = [EmbedTest]::GetWindowLongPtrW($ig,-16)
$initial = [Windows]::Bounds($ig)
$embedded = $false
function Restore-Guest {
    if ([Windows]::Pid($ig) -ne $guestPid) { return }
    if ($embedded) {
        [void][EmbedTest]::SetParent($ig,[intptr]::Zero)
        [void][EmbedTest]::SetWindowLongPtrW($ig,-16,$style)
    }
    [void][Windows]::SetWindowPos($ig,0,$initial.Left,$initial.Top,$initial.Width,$initial.Height,0x70)
}
try {
    [Console]::WriteLine("ready")
    while (($line = [Console]::ReadLine()) -and $line -ne 'exit') {
        if ([Windows]::Pid($ig) -ne $guestPid -or [Windows]::Pid($crm) -ne $hostPid) { throw 'Lost window' }
        $part = $line.Split(' ')
        switch ($part[0]) {
            'embed' {
                if (![Windows]::AreDpiAwarenessContextsEqual([Windows]::GetWindowDpiAwarenessContext($crm),[Windows]::GetWindowDpiAwarenessContext($ig))) { throw 'DPI mismatch' }
                $embedded = $true
                [void][EmbedTest]::SetWindowLongPtrW($ig,-16,[intptr](($style.ToInt64() -band 0x7fffffff) -bor 0x40000000))
                [void][EmbedTest]::SetParent($ig,$crm)
            }
            'place' {
                $hostRect = [Windows]::Client($crm)
                $x = [int]$part[1]
                $y = [int]$part[2]
                if (!$embedded) { $x += $hostRect.Left; $y += $hostRect.Top }
                [void][Windows]::SetWindowPos($ig,0,$x,$y,[int]$part[3],[int]$part[4],0x70)
            }
            'move' { [void][Windows]::SetWindowPos($crm,0,45,65,1120,740,0x14) }
            'min' { [void][Windows]::ShowWindowAsync($crm,6) }
            'max' { [void][Windows]::ShowWindowAsync($crm,3) }
            'restore' { [void][Windows]::ShowWindowAsync($crm,9) }
            'reset' { Restore-Guest; $embedded=$false }
            'hide' { [void][Windows]::ShowWindowAsync($ig,0) }
        }
        Start-Sleep -Milliseconds 240
        $r = [Windows]::Bounds($ig)
        $pt = New-Object Windows+Point
        $pt.X = $r.Left + [int]($r.Width/2); $pt.Y = $r.Top + [int]($r.Height/2)
        $fg=[Windows]::GetForegroundWindow()
        $report = @{
            dpi=[Windows]::GetDpiForWindow($crm)
            host=[Windows]::Client($crm).ToString()
            guest=$r.ToString()
            child=([EmbedTest]::GetParent($ig) -eq $crm)
            hit=([Windows]::Pid([Windows]::WindowFromPoint($pt)) -eq $guestPid)
            restored=([Windows]::Bounds($ig).ToString() -eq $initial.ToString() -and [EmbedTest]::GetWindowLongPtrW($ig,-16) -eq $style)
            focus=$(if($fg -eq $crm){'host'}elseif($fg -eq $ig){'guest'}else{'other'})
            minimized=[Windows]::IsIconic($crm)
            visible=[Windows]::IsWindowVisible($ig)
        }
        [Console]::WriteLine(($report | ConvertTo-Json -Compress))
    }
} finally { Restore-Guest }
