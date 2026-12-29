param($Exe, $Out)
$ErrorActionPreference = 'Continue'; [Console]::OutputEncoding = [Text.Encoding]::UTF8
New-Item -ItemType Directory -Force $Out | Out-Null; $D = "$env:TEMP\1time-data"; $env:ONETIME_DATA = $D
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices; using System.Text;
public class U { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f,int x,int y,uint d,UIntPtr e); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h,StringBuilder s,int n); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p,IntPtr a,string c,string t); [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,[Out] int[] r); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  public static int[] Widest(string t) { int[] best = new int[4]; IntPtr h = IntPtr.Zero; while ((h = FindWindowEx(IntPtr.Zero, h, null, t)) != IntPtr.Zero) { int[] r = new int[4]; if (IsWindowVisible(h) && GetWindowRect(h, r) && r[2] - r[0] > best[2] - best[0]) best = r; } return best; } }
'@
[U]::SetProcessDPIAware() | Out-Null
$wa = [Windows.Forms.Screen]::PrimaryScreen.WorkingArea; $R = $wa.Right; $B = $wa.Bottom; "可用区 $wa"
function Shot($n) { $s = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object Drawing.Bitmap $s.Width, $s.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save("$Out\$n.png"); $g.Dispose(); $b.Dispose() }
function MoveTo($x, $y) { [U]::SetCursorPos([int]$x, [int]$y) | Out-Null; Start-Sleep -Milliseconds 60 }
function Clk { [U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 40; [U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero) }
function Front { $s = New-Object Text.StringBuilder 200; [U]::GetWindowText([U]::GetForegroundWindow(), $s, 200) | Out-Null; $s.ToString() }
function Go($t, $open, $lang = 'zh') { Get-Process 1time -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1; node test/sample.js $D $t $lang; if ($open) { $env:ONETIME_OPEN = '1' } else { Remove-Item Env:ONETIME_OPEN -ErrorAction SilentlyContinue }; Start-Process $Exe; node test/ready.js $D | Out-Host; Start-Sleep 4 }
function Row($k) { $B - 10 - 608 + 63 + 42 * ($k - 1) + 21 }
$X = $R - 60; $Y = $B - 30
Start-Process notepad; Start-Sleep 3; Go apple
if (-not (Get-Process 1time -ErrorAction SilentlyContinue)) { '启动失败'; exit 1 }
$n = (Get-Process notepad -ErrorAction SilentlyContinue | Select-Object -First 1); if ($n) { (New-Object -ComObject WScript.Shell).AppActivate($n.Id) | Out-Null }
"前台：$(Front)"; Shot 01-pill
MoveTo ($X - 200) ($Y - 200); MoveTo $X $Y; Start-Sleep 1; Shot 02-open; "展开后前台：$(Front)"
MoveTo ($R - 250) (Row 2); Start-Sleep -Milliseconds 200; Clk; Start-Sleep 1; node test/show.js $D 点第2行 a2; if ($LASTEXITCODE) { $bad = 1 }; "点击后前台：$(Front)"
MoveTo ($R - 250) (Row 4); Start-Sleep -Milliseconds 200; MoveTo ($R - 79) (Row 4); Start-Sleep -Milliseconds 200; Clk; Start-Sleep 1; node test/show.js $D 第4行同时做 a2+a4; if ($LASTEXITCODE) { $bad = 1 }; Shot 03-parallel
MoveTo 300 300; Start-Sleep 1; MoveTo $X $Y; Start-Sleep 1; MoveTo ($R - 83) ($B - 10 - 608 + 23); Start-Sleep -Milliseconds 300; Shot 04-tools; Clk; Start-Sleep 1
[Windows.Forms.SendKeys]::SendWait('hello'); Start-Sleep -Milliseconds 500; Shot 05-typing; [Windows.Forms.SendKeys]::SendWait('{ENTER}'); Start-Sleep -Milliseconds 400; [Windows.Forms.SendKeys]::SendWait('second{ENTER}'); Start-Sleep -Milliseconds 500; [Windows.Forms.SendKeys]::SendWait('{ESC}'); Start-Sleep -Milliseconds 500; node test/show.js $D 连加两件; "打字后前台：$(Front)"; MoveTo 300 300; Start-Sleep 1
foreach ($t in 'code', 'pixel', 'paper') { Go $t; MoveTo ($X - 150) ($Y - 150); MoveTo $X $Y; Start-Sleep 1; Shot "06-$t"; MoveTo 300 300; Start-Sleep 1 }
# 安排到点：自动换过去、弹出提醒，点“先不换”退回原来那件
$env:PLAN_IN = '30'; $t1 = (Get-Date).AddSeconds(33); Go apple; Remove-Item Env:PLAN_IN; while ((Get-Date) -lt $t1.AddSeconds(2)) { Start-Sleep -Milliseconds 300 }; Shot 06-plan; node test/show.js $D 到点自动换 a1; if ($LASTEXITCODE) { $bad = 1 }; "提醒时前台：$(Front)"
MoveTo ($R - 49) ($B - 39); Start-Sleep -Milliseconds 400; Clk; Start-Sleep 1; node test/show.js $D 点不换 a3; if ($LASTEXITCODE) { $bad = 1 }; MoveTo 300 300; Start-Sleep 1; Go paper
MoveTo $X ($Y - 6); [U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); foreach ($i in 1..14) { MoveTo ($X - ($X - 120) * $i / 14) ($Y - ($Y - 60) * $i / 14) }; [U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep 1; node test/show.js $D 拖到左上; MoveTo 100 60; Start-Sleep 1; Shot 08-topleft; MoveTo 700 700; Start-Sleep 1
foreach ($t in 'apple', 'pixel', 'code', 'paper') { Go $t $true; foreach ($i in 1..10) { Shot "09-main-$t"; $r = node test/painted.js "$Out\09-main-$t.png"; $e = $LASTEXITCODE; if (-not $e) { break }; Start-Sleep 2 }; "[$t] $r"; if ($e) { $bad = 1 }; $q = [U]::Widest('1time'); $ok = $q[2] - $q[0] -gt 500 -and $q[1] -ge $wa.Top -and $q[3] -le $B; "[$t] 日历窗口 $q$(if (-not $ok) { '，不对：超出了屏幕能用的地方' })"; if (-not $ok) { $bad = 1 } }
Go apple $true en; foreach ($i in 1..6) { Shot '10-en-main'; $r = node test/painted.js "$Out\10-en-main.png"; $e = $LASTEXITCODE; if (-not $e) { break }; Start-Sleep 2 }; "[英文] $r"; if ($e) { $bad = 1 }
Go apple $false en; MoveTo ($X - 150) ($Y - 150); MoveTo $X $Y; Start-Sleep 1; Shot '10-en-bar'; MoveTo 300 300; Start-Sleep 1
Go apple; '空转占用：'; Get-Process | Where-Object { $_.Name -match '1time|msedgewebview2' } | Select-Object Name, Id, @{n = 'MB'; e = { [int]($_.WorkingSet64 / 1MB) } }, @{n = '私有MB'; e = { [int]($_.PrivateMemorySize64 / 1MB) } } | Format-Table
$p = Get-Process 1time, msedgewebview2 -ErrorAction SilentlyContinue; $a = ($p | Measure-Object CPU -Sum).Sum; Start-Sleep 20; $p | ForEach-Object { $_.Refresh() }; "20 秒里用的 CPU 时间：$(($p | Measure-Object CPU -Sum).Sum - $a) 秒"
if ($bad) { exit 1 }; exit 0
