param([ValidateSet('get','set','change')][string]$Action = 'get', [int]$Value = 0)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class Lights {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct PM { public IntPtr h; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string name; }
  delegate bool Each(IntPtr m, IntPtr dc, IntPtr r, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, Each fn, IntPtr p);
  [DllImport("dxva2.dll")] static extern bool GetNumberOfPhysicalMonitorsFromHMONITOR(IntPtr m, out uint n);
  [DllImport("dxva2.dll", CharSet = CharSet.Unicode)] static extern bool GetPhysicalMonitorsFromHMONITOR(IntPtr m, uint n, [Out] PM[] list);
  [DllImport("dxva2.dll")] static extern bool DestroyPhysicalMonitor(IntPtr h);
  [DllImport("dxva2.dll")] static extern bool GetMonitorBrightness(IntPtr h, out uint min, out uint now, out uint max);
  [DllImport("dxva2.dll")] static extern bool SetMonitorBrightness(IntPtr h, uint v);
  // action: 0 get, 1 set, 2 change. Gives the brightness of each monitor in percent, -1 where it cannot be reached.
  public static int[] Run(int action, int value) {
    var all = new List<IntPtr>(); var res = new List<int>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (m, d, r, p) => { all.Add(m); return true; }, IntPtr.Zero);
    foreach (var m in all) {
      uint n; if (!GetNumberOfPhysicalMonitorsFromHMONITOR(m, out n) || n == 0) { res.Add(-1); continue; }
      var list = new PM[n]; if (!GetPhysicalMonitorsFromHMONITOR(m, n, list)) { res.Add(-1); continue; }
      foreach (var pm in list) {
        uint min, now, max; bool ok = false; int percent = -1;
        now = min = max = 0;
        for (int t = 0; t < 3 && !ok; t++) { ok = GetMonitorBrightness(pm.h, out min, out now, out max) && max > min; if (!ok) System.Threading.Thread.Sleep(60); }
        if (ok) {
          percent = (int)Math.Round(100.0 * (now - min) / (max - min));
          if (action != 0) {
            int want = Math.Max(0, Math.Min(100, action == 1 ? value : percent + value));
            if (SetMonitorBrightness(pm.h, (uint)Math.Round(min + (max - min) * want / 100.0))) percent = want; else percent = -1;
          }
        }
        res.Add(percent); DestroyPhysicalMonitor(pm.h);
      }
    }
    return res.ToArray();
  }
}
'@
$levels = @([Lights]::Run(@{ get = 0; set = 1; change = 2 }[$Action], $Value))
# A laptop's own screen is reached another way.
if (-not ($levels | Where-Object { $_ -ge 0 })) {
  try {
    $now = (Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1).CurrentBrightness
    if ($Action -ne 'get') {
      $want = if ($Action -eq 'set') { $Value } else { $now + $Value }
      $want = [Math]::Max(0, [Math]::Min(100, $want))
      Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$want } | Out-Null
      $now = $want
    }
    $levels = @([int]$now)
  } catch { }
}
ConvertTo-Json -Compress @{ levels = @($levels) }
