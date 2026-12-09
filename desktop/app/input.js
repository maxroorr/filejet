// FILEJET — Remote Control input engine (Windows).
// Runs a hidden PowerShell process with a tiny C# helper (user32 SendInput), fed line commands on stdin.
// No native modules, nothing to install. On other platforms commands are only logged (used by tests).
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CS = String.raw`
using System; using System.Runtime.InteropServices;
public static class FJ {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  public static string Pos() { POINT p; GetCursorPos(out p); return p.X + " " + p.Y; }
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, int data, UIntPtr extra);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr extra);
  [StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Explicit)] public struct InputUnion { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public InputUnion U; }
  [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint n, INPUT[] inputs, int size);
  static bool Ext(int vk) { return vk == 0x25 || vk == 0x26 || vk == 0x27 || vk == 0x28 || vk == 0x2D || vk == 0x2E || vk == 0x24 || vk == 0x23 || vk == 0x21 || vk == 0x22 || vk == 0x5B; }
  public static void Down(int vk) { keybd_event((byte)vk, 0, Ext(vk) ? 1u : 0u, UIntPtr.Zero); }
  public static void Up(int vk) { keybd_event((byte)vk, 0, Ext(vk) ? 3u : 2u, UIntPtr.Zero); }
  public static void Combo(string list) {
    var parts = list.Split('+'); foreach (var p in parts) Down(Convert.ToInt32(p, 16));
    for (int i = parts.Length - 1; i >= 0; i--) Up(Convert.ToInt32(parts[i], 16));
  }
  public static void Text(string s) {
    foreach (char ch in s) {
      var a = new INPUT[2];
      a[0].type = 1; a[0].U.ki.wScan = ch; a[0].U.ki.dwFlags = 4;
      a[1].type = 1; a[1].U.ki.wScan = ch; a[1].U.ki.dwFlags = 6;
      SendInput(2, a, Marshal.SizeOf(typeof(INPUT)));
    }
  }
  public static void Btn(string which, bool down) {
    uint f = which == "r" ? (down ? 0x08u : 0x10u) : which == "m" ? (down ? 0x20u : 0x40u) : (down ? 0x02u : 0x04u);
    mouse_event(f, 0, 0, 0, UIntPtr.Zero);
  }
  public static void Wheel(int d) { mouse_event(0x0800, 0, 0, d, UIntPtr.Zero); }
  public static void HWheel(int d) { mouse_event(0x1000, 0, 0, d, UIntPtr.Zero); }
}`;

const PS = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
${CS}
'@
[FJ]::SetProcessDPIAware() | Out-Null
[Console]::Out.WriteLine('READY'); [Console]::Out.Flush()
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($line -eq $null -or $line -eq 'Q') { break }
  try {
    $p = $line.Split(' ', 2)
    switch ($p[0]) {
      'M' { $xy = $p[1].Split(' '); [FJ]::SetCursorPos([int]$xy[0], [int]$xy[1]) | Out-Null }
      'D' { [FJ]::Btn($p[1], $true) }
      'U' { [FJ]::Btn($p[1], $false) }
      'W' { [FJ]::Wheel([int]$p[1]) }
      'H' { [FJ]::HWheel([int]$p[1]) }
      'K' { [FJ]::Combo($p[1]) }
      'P' { [Console]::Out.WriteLine('POS ' + [FJ]::Pos()); [Console]::Out.Flush() }
      'T' { [FJ]::Text([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p[1]))) }
    }
  } catch { [Console]::Error.WriteLine($_.Exception.Message) }
}
`;

class InputEngine {
  constructor({ log } = {}) { this.proc = null; this.ready = false; this.queue = []; this.log = log || (() => {}); }
  start() {
    if (this.proc) return;
    if (process.platform !== 'win32') { this.ready = true; return; }
    const file = path.join(os.tmpdir(), 'filejet-input.ps1');
    fs.writeFileSync(file, PS);
    this.proc = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    this.proc.stdout.on('data', d => { if (!this.ready && String(d).includes('READY')) { this.ready = true; for (const l of this.queue.splice(0)) this.write(l); } });
    this.proc.stderr.on('data', d => this.log('input-error', String(d)));
    this.proc.on('exit', () => { this.proc = null; this.ready = false; });
  }
  write(line) {
    if (process.platform !== 'win32') { this.log('input', line); return; }
    if (!this.proc) this.start();
    if (!this.ready) { this.queue.push(line); return; }
    try { this.proc.stdin.write(line + '\n'); } catch {}
  }
  stop() { if (this.proc) { try { this.proc.stdin.write('Q\n'); } catch {} setTimeout(() => { try { this.proc && this.proc.kill(); } catch {} }, 800); } }
}

// Virtual-key codes for the shortcut bar
const VK = { enter: '0D', backspace: '08', tab: '09', esc: '1B', space: '20', left: '25', up: '26', right: '27', down: '28', del: '2E', home: '24', end: '23', pgup: '21', pgdn: '22', win: '5B', ctrl: '11', alt: '12', shift: '10', f5: '74', c: '43', v: '56', z: '5A', a: '41', d: '44', volup: 'AF', voldn: 'AE', mute: 'AD', play: 'B3' };
function comboFor(keys) { return keys.map(k => VK[k] || null).filter(Boolean).join('+'); }

module.exports = { InputEngine, comboFor, PS };
