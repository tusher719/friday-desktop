param([ValidateSet('get','set','change','mute','unmute')][string]$Action = 'get', [int]$Value = 0)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int a(); int b(); int c(); int d();
  int SetMasterVolumeLevelScalar(float level, ref Guid ctx);
  int e();
  int GetMasterVolumeLevelScalar(out float level);
  int f(); int g(); int h(); int i();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
  int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int a();
  int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice dev);
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator {}
public static class Vol {
  static IAudioEndpointVolume Get() {
    IMMDevice dev; object o; Guid id = typeof(IAudioEndpointVolume).GUID;
    Marshal.ThrowExceptionForHR(((IMMDeviceEnumerator)new MMDeviceEnumerator()).GetDefaultAudioEndpoint(0, 1, out dev));
    Marshal.ThrowExceptionForHR(dev.Activate(ref id, 23, IntPtr.Zero, out o));
    return (IAudioEndpointVolume)o;
  }
  public static int Level() { float f; Marshal.ThrowExceptionForHR(Get().GetMasterVolumeLevelScalar(out f)); return (int)Math.Round(f * 100); }
  public static void SetLevel(int v) { Guid g = Guid.Empty; Marshal.ThrowExceptionForHR(Get().SetMasterVolumeLevelScalar(Math.Max(0, Math.Min(100, v)) / 100f, ref g)); }
  public static bool Muted() { bool m; Marshal.ThrowExceptionForHR(Get().GetMute(out m)); return m; }
  public static void Mute(bool m) { Guid g = Guid.Empty; Marshal.ThrowExceptionForHR(Get().SetMute(m, ref g)); }
}
'@
switch ($Action) {
  'set'    { [Vol]::SetLevel($Value) }
  'change' { [Vol]::SetLevel([Vol]::Level() + $Value) }
  'mute'   { [Vol]::Mute($true) }
  'unmute' { [Vol]::Mute($false) }
}
@{ level = [Vol]::Level(); muted = [Vol]::Muted() } | ConvertTo-Json -Compress
