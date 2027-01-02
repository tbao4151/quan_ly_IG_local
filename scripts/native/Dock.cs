using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

// A sibling window, never a child of the personal browser. All UI work runs on
// the WinForms message pump. stdin is a private, numeric-only layout channel.
public sealed class Dock : ApplicationContext {
    const string Marker = "FlowerCRM.App.5173";
    delegate void WinEvent(IntPtr hook, uint ev, IntPtr w, int obj, int child, uint thread, uint time);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint first, uint last, IntPtr module, WinEvent cb, uint pid, uint tid, uint flags);
    [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hook);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr w);
    [DllImport("user32.dll")] static extern int GetWindowLongW(IntPtr w, int index);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr w, uint command);

    readonly IntPtr host, guest;
    readonly int hostPid, guestPid;
    readonly CrmWin32.Rect original;
    readonly CrmWin32.DockFrame frame;
    readonly bool maximized, minimized;
    readonly WinEvent events;
    readonly IntPtr foregroundHook, hostHook, guestHook;
    readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
    readonly Control dispatcher = new Control();
    int[] box;
    long heartbeat;
    bool hidden, placed, pending, moving, restored;
    string status;

    static IntPtr Unique(int pid, bool app) {
        IntPtr found = IntPtr.Zero;
        foreach (var w in CrmWin32.Chrome(pid)) {
            if (!CrmWin32.IsWindowVisible(w)) continue;
            if (app && CrmWin32.GetProp(w, Marker) == IntPtr.Zero) continue;
            if (found != IntPtr.Zero) throw new InvalidOperationException();
            found = w;
        }
        if (found == IntPtr.Zero) throw new InvalidOperationException();
        return found;
    }

    Dock(int pid, string path) {
        guestPid = pid;
        guest = Unique(pid, false);
        host = Unique(0, true);
        hostPid = CrmWin32.Pid(host);
        if (hostPid == pid || !String.Equals(Process.GetProcessById(hostPid).MainModule.FileName, path,
                StringComparison.OrdinalIgnoreCase)) throw new InvalidOperationException();
        original = CrmWin32.Bounds(guest);
        frame = new CrmWin32.DockFrame(guest);
        maximized = CrmWin32.IsZoomed(guest);
        minimized = CrmWin32.IsIconic(guest);
        if (!minimized) Hide("hidden");
        dispatcher.CreateControl();
        events = Changed;
        // Out-of-context notifications only. Never monitor keyboard or mouse input.
        foregroundHook = SetWinEventHook(3, 3, IntPtr.Zero, events, 0, 0, 0);
        hostHook = SetWinEventHook(0x800B, 0x800B, IntPtr.Zero, events, (uint)hostPid, 0, 0);
        guestHook = SetWinEventHook(0x800B, 0x800B, IntPtr.Zero, events, (uint)guestPid, 0, 0);
        timer.Interval = 300;
        timer.Tick += delegate { Update(); };
        timer.Start();
        heartbeat = Stopwatch.GetTimestamp();
        new Thread(Read) { IsBackground = true }.Start();
    }

    void Changed(IntPtr hook, uint ev, IntPtr w, int obj, int child, uint tid, uint time) {
        if (restored || pending || (ev != 3 && (obj != 0 || (w != host && w != guest)))) return;
        pending = true;
        dispatcher.BeginInvoke(new Action(delegate { pending = false; Update(); }));
    }

    void Read() {
        try {
            string line;
            while ((line = Console.ReadLine()) != null) {
                int[] next = Array.ConvertAll(line.Split(' '), Int32.Parse);
                if (next.Length != 6) break;
                dispatcher.BeginInvoke(new Action(delegate {
                    box = next;
                    heartbeat = Stopwatch.GetTimestamp();
                    Update();
                }));
            }
        } catch { }
        if (!restored) dispatcher.BeginInvoke(new Action(ExitThread));
    }

    void Report(string next) {
        if (next == status) return;
        status = next;
        Console.WriteLine(status);
    }

    void Hide(string reason) {
        if (CrmWin32.IsWindowVisible(guest) && !CrmWin32.IsIconic(guest)) CrmWin32.ShowWindowAsync(guest, 0);
        hidden = true;
        Report(reason);
    }

    void Update() {
        if (restored || moving) return;
        moving = true;
        try {
            if (CrmWin32.Pid(host) != hostPid || CrmWin32.GetProp(host, Marker) == IntPtr.Zero ||
                CrmWin32.Pid(guest) != guestPid) {
                ExitThread();
                return;
            }
            if (box == null) return;
            // A file chooser owned by the Agent must stay usable.
            if (!IsWindowEnabled(guest)) return;
            IntPtr fg = CrmWin32.GetForegroundWindow();
            bool active = fg == host || fg == guest || CrmWin32.GetAncestor(fg, 3) == guest;
            if (box[4] == 0 || (Stopwatch.GetTimestamp()-heartbeat) > 10 * Stopwatch.Frequency || CrmWin32.IsIconic(host) || !CrmWin32.IsWindowVisible(host)) {
                Hide("hidden");
                return;
            }
            if (!active) Hide("hidden");
            CrmWin32.Rect r = CrmWin32.Client(host);
            int x = box[0], top = r.Height - box[5] + box[1], width = box[2], height = box[3];
            uint dpi = CrmWin32.GetDpiForWindow(host);
            if (Math.Abs(r.Width - box[4]) > 3 || x < 0 || top < 0 || x + width > r.Width + 1 ||
                top + height > r.Height + 1 || width < 530 * dpi / 96 || height < 340 * dpi / 96) {
                Hide("small");
                return;
            }
            if (!frame.Constrain()) { Hide("failed"); return; }
            if (CrmWin32.IsIconic(guest) || CrmWin32.IsZoomed(guest)) {
                if (!active) return;
                if (!CrmWin32.Clip(guest, new CrmWin32.Rect { Right = 1, Bottom = 1 })) { Hide("failed"); return; }
                placed = true;
                CrmWin32.ShowWindowAsync(guest, 4); // SW_SHOWNOACTIVATE
                return;
            }
            CrmWin32.Rect g = CrmWin32.Bounds(guest);
            var view = CrmWin32.Content(guest);
            if (view.Height == 0) { Hide("failed"); return; }
            int dx = view.Left - g.Left, dy = view.Top - g.Top;
            var region = new CrmWin32.Rect { Left = dx, Top = dy, Right = dx + width, Bottom = dy + height };
            int left = r.Left + x - dx, y = r.Top + top - dy;
            width += g.Width - view.Width;
            height += g.Height - view.Height;
            if (!CrmWin32.Clip(guest, region)) { Hide("failed"); return; }
            placed = true;
            bool changed = g.Left != left || g.Top != y || g.Width != width || g.Height != height;
            if (!active) {
                // Keep the hidden viewport ready without raising the Agent over another app.
                if (changed) CrmWin32.SetWindowPos(guest, IntPtr.Zero, left, y, width, height, 0x14);
                return;
            }
            // Raise only within the active pair. Never use HWND_TOPMOST or activate the Agent.
            IntPtr above = GetWindow(host, 3); // GW_HWNDPREV
            bool raise = fg == host && above != guest;
            // HWND_TOP can be ignored by the foreground lock. Insert directly above
            // the tagged CRM, without joining the topmost group or activating Chrome.
            IntPtr after = raise && above != IntPtr.Zero && (GetWindowLongW(above, -20) & 8) == 0
                ? above : IntPtr.Zero;
            if (changed || hidden || !CrmWin32.IsWindowVisible(guest) || raise) {
                if (!CrmWin32.SetWindowPos(guest, after, left, y, width, height, 0x50)) {
                    ExitThread();
                    return;
                }
                placed = true;
                hidden = false;
                g = CrmWin32.Bounds(guest);
                if (!CrmWin32.Clip(guest, region) || Math.Abs(g.Left-left) > 1 || Math.Abs(g.Top-y) > 1 ||
                    Math.Abs(g.Width-width) > 1 || Math.Abs(g.Height-height) > 1) {
                    Hide("small");
                    return;
                }
            }
            var center = new CrmWin32.Point { X = left + width / 2, Y = y + height / 2 };
            if (fg == host && CrmWin32.Pid(CrmWin32.WindowFromPoint(center)) != guestPid) {
                Report("failed");
                return;
            }
            Report("docked");
        } catch { ExitThread(); }
        finally { moving = false; }
    }

    void Restore() {
        if (restored) return;
        restored = true;
        timer.Stop();
        foreach (IntPtr h in new [] { foregroundHook, hostHook, guestHook }) if (h != IntPtr.Zero) UnhookWinEvent(h);
        if (CrmWin32.Pid(guest) != guestPid || (!placed && !hidden)) return;
        if (placed) CrmWin32.Unclip(guest);
        frame.Restore();
        if (!maximized && !minimized) {
            CrmWin32.SetWindowPos(guest, IntPtr.Zero, original.Left, original.Top, original.Width, original.Height, 0x54);
        } else CrmWin32.ShowWindowAsync(guest, minimized ? 9 : 3);
    }

    public static void Run(int pid, string path) {
        if (CrmWin32.SetThreadDpiAwarenessContext(new IntPtr(-4)) == IntPtr.Zero) throw new InvalidOperationException();
        using (var dock = new Dock(pid, path)) {
            try { Application.Run(dock); }
            finally { dock.Restore(); }
        }
    }
}
