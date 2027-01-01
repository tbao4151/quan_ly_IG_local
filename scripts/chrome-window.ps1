param(
    [Parameter(Mandatory)][ValidateSet('show', 'close')][string]$Action,
    [string]$ChromePath,
    [ValidatePattern('^(isolated|Default|Profile [1-9]\d{0,8})$')][string]$ProfileDirectory
)

$ErrorActionPreference = 'Stop'
# Chrome can own many unrelated windows in one process. Tag only a newly
# opened app HWND. Windows discards the tag when the window is destroyed.
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class CrmWindow {
    const string Tag = "FlowerCRM.App.5173";
    delegate bool Callback(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback callback, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w, StringBuilder name, int size);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr w, StringBuilder title, int size);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w, out int pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern bool SetProp(IntPtr w, string key, IntPtr value);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr GetProp(IntPtr w, string key);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr w, int command);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr w);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr w, uint message, IntPtr a, IntPtr b);

    public static IntPtr[] Windows() {
        var windows = new List<IntPtr>();
        EnumWindows(delegate(IntPtr w, IntPtr data) {
            var name = new StringBuilder(64);
            if (GetClassName(w, name, 64) > 0 && name.ToString() == "Chrome_WidgetWin_1") windows.Add(w);
            return true;
        }, IntPtr.Zero);
        return windows.ToArray();
    }

    public static int AppProcess(IntPtr w) {
        var title = new StringBuilder(64);
        int pid;
        if (IsWindowVisible(w) && GetWindowText(w, title, 64) > 0 && title.ToString() == "Flower CRM"
            && GetWindowThreadProcessId(w, out pid) != 0) return pid;
        return 0;
    }

    public static long Owner(IntPtr w) { return GetProp(w, Tag).ToInt64(); }
    public static bool Mark(IntPtr w, int owner) { return SetProp(w, Tag, new IntPtr(owner)); }
    public static void Focus(IntPtr w) {
        ShowWindowAsync(w, 3); // SW_MAXIMIZE, including when Chrome was already running
        SetForegroundWindow(w);
    }
    public static bool Close(IntPtr w) {
        return Owner(w) != 0 && AppProcess(w) != 0 && PostMessage(w, 0x0010, IntPtr.Zero, IntPtr.Zero);
    }
}
'@

function Test-CrmWindow([IntPtr]$Handle) {
    $processId = [CrmWindow]::AppProcess($Handle)
    if (!$processId) { return $false }
    $browser = Get-Process -Id $processId -ErrorAction SilentlyContinue
    return $browser -and $browser.ProcessName -eq 'chrome' -and $browser.Path -eq $ChromePath
}

$mutex = [Threading.Mutex]::new($false, 'Local\FlowerCRM.App.5173')
if (!$mutex.WaitOne(15000)) { throw 'CRM window busy' }
try {
    $before = [CrmWindow]::Windows()
    if ($Action -eq 'close') {
        foreach ($window in $before) {
            if ([CrmWindow]::Owner($window) -and (Test-CrmWindow $window)) {
                if (![CrmWindow]::Close($window)) { throw 'Cannot close CRM window' }
            }
        }
        return
    }

    $arguments = '--app=http://127.0.0.1:5173 --start-maximized'
    if ($ProfileDirectory -eq 'isolated') {
        $owner = 1
        $ui = Join-Path $env:LOCALAPPDATA 'FlowerCRM\ui-profile'
        $arguments += ' --profile-directory=Default --no-first-run --no-default-browser-check --user-data-dir="' + $ui + '"'
    } else {
        $owner = if ($ProfileDirectory -eq 'Default') { 2 } else { 2 + [int]$ProfileDirectory.Substring(8) }
        $arguments += ' --profile-directory="' + $ProfileDirectory + '"'
    }
    foreach ($window in $before) {
        if ([CrmWindow]::Owner($window) -eq $owner -and (Test-CrmWindow $window)) {
            [CrmWindow]::Focus($window)
            return
        }
    }
    Start-Process -FilePath $ChromePath -ArgumentList $arguments -WindowStyle Maximized
    for ($i = 0; $i -lt 120; $i++) {
        Start-Sleep -Milliseconds 100
        foreach ($window in [CrmWindow]::Windows()) {
            if ($window -notin $before -and (Test-CrmWindow $window)) {
                if (![CrmWindow]::Mark($window, $owner)) { throw 'Cannot tag CRM window' }
                [CrmWindow]::Focus($window)
                return
            }
        }
    }
    throw 'Cannot identify CRM window'
} finally {
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
