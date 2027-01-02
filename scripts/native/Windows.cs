using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

// All measurements use physical pixels on a per-monitor-aware thread.
public static class CrmWin32 {
    [StructLayout(LayoutKind.Sequential)]
    public struct Rect {
        public int Left, Top, Right, Bottom;
        public int Width { get { return Right - Left; } }
        public int Height { get { return Bottom - Top; } }
        public override string ToString() { return Left + "," + Top + "," + Width + "," + Height; }
    }
    public struct Point { public int X, Y; }
    delegate bool Callback(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback callback, IntPtr data);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w, StringBuilder name, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w, out int pid);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr w);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr w);
    [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr w);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr w);
    [DllImport("user32.dll")] public static extern IntPtr GetWindowDpiAwarenessContext(IntPtr w);
    [DllImport("user32.dll")] public static extern bool AreDpiAwarenessContextsEqual(IntPtr a, IntPtr b);
    [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr w, out Rect r);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr w, out Rect r);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr w, ref Point point);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr w, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr w, int command);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr GetProp(IntPtr w, string key);
    [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Point point);
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr w, uint flags);

    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, Callback callback, IntPtr data);
    [DllImport("user32.dll")] static extern int SetWindowRgn(IntPtr w, IntPtr region, bool paint);
    [DllImport("user32.dll")] static extern int GetWindowRgnBox(IntPtr w, out Rect r);
    [DllImport("gdi32.dll")] static extern IntPtr CreateRectRgn(int left, int top, int right, int bottom);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);

    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w, int key, out int value, int bytes);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr w, int key, ref int value, int bytes);

    // The Windows 11 system backdrop is composed outside the GDI window region.
    // Keep the original settings for detach and never touch the host window.
    public sealed class DockFrame {
        const int RenderingEnabled = 1, RenderingPolicy = 2, SystemBackdrop = 38;
        const int Disabled = 1, NoBackdrop = 1;
        readonly IntPtr window;
        readonly int backdrop, policy;
        readonly bool hasBackdrop, hasPolicy;

        public DockFrame(IntPtr w) {
            window = w;
            hasBackdrop = DwmGetWindowAttribute(w, SystemBackdrop, out backdrop, 4) == 0;
            int enabled;
            hasPolicy = DwmGetWindowAttribute(w, RenderingEnabled, out enabled, 4) == 0;
            policy = enabled == 0 ? Disabled : 0; // Use window style on restore.
        }
        bool Set(int key, int value) {
            return DwmSetWindowAttribute(window, key, ref value, 4) == 0;
        }
        public bool Constrain() {
            int current;
            if (hasBackdrop && DwmGetWindowAttribute(window, SystemBackdrop, out current, 4) == 0 &&
                current != NoBackdrop && !Set(SystemBackdrop, NoBackdrop)) return false;
            if (hasPolicy && DwmGetWindowAttribute(window, RenderingEnabled, out current, 4) == 0 &&
                current != 0 && !Set(RenderingPolicy, Disabled)) return false;
            return true;
        }
        public void Restore() {
            if (hasPolicy) Set(RenderingPolicy, policy);
            if (hasBackdrop) Set(SystemBackdrop, backdrop);
        }
    }

    public static Rect ClipBounds(IntPtr w) {
        Rect r;
        return GetWindowRgnBox(w, out r) == 2 ? r : new Rect();
    }
    public static bool Clip(IntPtr w, Rect r) {
        if (ClipBounds(w).Equals(r)) return true;
        var region = CreateRectRgn(r.Left, r.Top, r.Right, r.Bottom);
        if (region == IntPtr.Zero) return false;
        if (SetWindowRgn(w, region, true) != 0) return true; // Windows owns the region on success.
        DeleteObject(region);
        return false;
    }
    public static void Unclip(IntPtr w) { SetWindowRgn(w, IntPtr.Zero, true); }
    public static Rect Content(IntPtr w) {
        var client = Client(w);
        var viewport = new Rect();
        EnumChildWindows(w, delegate(IntPtr child, IntPtr data) {
            var name = new StringBuilder(64);
            Rect r;
            if (GetClassName(child, name, 64) == 0 || name.ToString() != "Chrome_RenderWidgetHostHWND" ||
                !GetWindowRect(child, out r) || r.Top <= client.Top || r.Height <= 0 ||
                Math.Abs(r.Bottom - client.Bottom) > 2 || Math.Abs(r.Width - client.Width) > 2 ||
                Math.Abs(r.Left - client.Left) > 2) return true;
            bool active = IsWindowVisible(child);
            if (active || r.Top > viewport.Top) viewport = r;
            return !active;
        }, IntPtr.Zero);
        return viewport;
    }

    public static int Pid(IntPtr w) {
        int pid;
        return GetWindowThreadProcessId(w, out pid) == 0 ? 0 : pid;
    }
    public static IntPtr[] Chrome(int pid) {
        var result = new List<IntPtr>();
        EnumWindows(delegate(IntPtr w, IntPtr data) {
            if (pid != 0 && Pid(w) != pid) return true;
            var name = new StringBuilder(64);
            if (GetClassName(w, name, 64) > 0 && name.ToString() == "Chrome_WidgetWin_1") result.Add(w);
            return true;
        }, IntPtr.Zero);
        return result.ToArray();
    }
    public static Rect Bounds(IntPtr w) {
        Rect r;
        if (!GetWindowRect(w, out r)) throw new InvalidOperationException();
        return r;
    }
    public static Rect Client(IntPtr w) {
        Rect r;
        var p = new Point();
        if (!GetClientRect(w, out r) || !ClientToScreen(w, ref p)) throw new InvalidOperationException();
        r.Left += p.X; r.Top += p.Y; r.Right += p.X; r.Bottom += p.Y;
        return r;
    }
}
