import type { BrowserWindow } from 'electron';
import { type ChildProcess, spawn } from 'node:child_process';

/**
 * Windows masaüstü zemin katmanı yöneticisi (sıfır dış native bağımlılık):
 * - Widget penceresinin sahibini (GWLP_HWNDPARENT) SHELLDLL_DefView barındıran
 *   Progman / WorkerW masaüstü kabuğuna bağlar (Win+D ile duvar kağıdı altına düşmez).
 * - SetWindowPos(HWND_BOTTOM, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE) ile pencereyi
 *   tüm normal uygulama pencerelerinin arkasında, doğrudan masaüstü zemininde tutar.
 */
const WIN32_HELPER_SCRIPT = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class NamazDesktopLayer {
    private static readonly IntPtr HWND_BOTTOM = new IntPtr(1);
    private const uint SWP_NOSIZE = 0x0001;
    private const uint SWP_NOMOVE = 0x0002;
    private const uint SWP_NOACTIVATE = 0x0010;
    private const int GWLP_HWNDPARENT = -8;

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool SetWindowPos(
        IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr FindWindow(string lpClassName, IntPtr lpWindowName);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr FindWindowEx(
        IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, IntPtr lpszWindow);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
    private static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongW")]
    private static extern int SetWindowLong32(IntPtr hWnd, int nIndex, int dwNewLong);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
    private static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")]
    private static extern int GetWindowLong32(IntPtr hWnd, int nIndex);

    private static IntPtr GetOwner(IntPtr hWnd) {
        return IntPtr.Size == 8
            ? GetWindowLongPtr64(hWnd, GWLP_HWNDPARENT)
            : new IntPtr(GetWindowLong32(hWnd, GWLP_HWNDPARENT));
    }

    private static void SetOwner(IntPtr hWnd, IntPtr owner) {
        if (IntPtr.Size == 8) {
            SetWindowLongPtr64(hWnd, GWLP_HWNDPARENT, owner);
        } else {
            SetWindowLong32(hWnd, GWLP_HWNDPARENT, owner.ToInt32());
        }
    }

    private static IntPtr FindDesktopHost() {
        IntPtr progman = FindWindow("Progman", IntPtr.Zero);
        if (progman != IntPtr.Zero &&
            FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", IntPtr.Zero) != IntPtr.Zero) {
            return progman;
        }
        IntPtr workerW = IntPtr.Zero;
        while ((workerW = FindWindowEx(IntPtr.Zero, workerW, "WorkerW", IntPtr.Zero)) != IntPtr.Zero) {
            if (FindWindowEx(workerW, IntPtr.Zero, "SHELLDLL_DefView", IntPtr.Zero) != IntPtr.Zero) {
                return workerW;
            }
        }
        return IntPtr.Zero;
    }

    public static void PinToDesktopBottom(long rawHandle) {
        if (rawHandle <= 0) return;
        IntPtr hwnd = new IntPtr(rawHandle);
        IntPtr desktopHost = FindDesktopHost();
        if (desktopHost != IntPtr.Zero && GetOwner(hwnd) != desktopHost) {
            SetOwner(hwnd, desktopHost);
        }
        SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
    }
}
"@

while (($line = [Console]::In.ReadLine()) -ne $null) {
    $trimmed = $line.Trim()
    if ($trimmed -eq 'EXIT') { break }
    $handle = 0L
    if ([Int64]::TryParse($trimmed, [ref]$handle)) {
        try { [NamazDesktopLayer]::PinToDesktopBottom($handle) } catch {}
    }
}
`;

export class Win32DesktopLayerManager {
  private worker: ChildProcess | null = null;
  private disposed = false;

  private ensureWorker(): ChildProcess | null {
    if (this.disposed || process.platform !== 'win32') {
      return null;
    }
    if (this.worker && !this.worker.killed && this.worker.stdin?.writable) {
      return this.worker;
    }

    try {
      const child = spawn(
        'powershell.exe',
        ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', WIN32_HELPER_SCRIPT],
        {
          windowsHide: true,
          stdio: ['pipe', 'ignore', 'ignore'],
        },
      );

      child.on('error', () => {
        this.worker = null;
      });
      child.on('exit', () => {
        if (this.worker === child) {
          this.worker = null;
        }
      });

      this.worker = child;
      return child;
    } catch {
      return null;
    }
  }

  /**
   * Verilen Electron penceresini Windows masaüstü zemin katmanına (HWND_BOTTOM) iter.
   */
  sendToDesktopBottom(window: BrowserWindow | null): void {
    if (!window || window.isDestroyed() || process.platform !== 'win32' || this.disposed) {
      return;
    }

    try {
      const handleBuffer = window.getNativeWindowHandle();
      const rawHandle =
        handleBuffer.length >= 8
          ? handleBuffer.readBigUInt64LE(0).toString()
          : String(handleBuffer.readUInt32LE(0));

      const worker = this.ensureWorker();
      if (worker?.stdin?.writable) {
        worker.stdin.write(`${rawHandle}\n`);
      }
    } catch {
      // Desteklenmeyen pencere tutamacı durumunda uygulamayı kesintiye uğratma
    }
  }

  /**
   * Uygulama kapanırken arka plan PowerShell işçisini temizce sonlandırır.
   */
  dispose(): void {
    this.disposed = true;
    if (!this.worker) {
      return;
    }
    try {
      if (this.worker.stdin?.writable) {
        this.worker.stdin.write('EXIT\n');
        this.worker.stdin.end();
      }
      this.worker.kill();
    } catch {
      // Süreç zaten kapanmış olabilir
    } finally {
      this.worker = null;
    }
  }
}
