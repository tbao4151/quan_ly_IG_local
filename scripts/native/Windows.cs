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
