# 在真的 Windows 上装一遍：全新安装、从早先的“在做”升级、覆盖安装、卸载。记录在哪一步都不能丢
param([string]$Setup)
$ErrorActionPreference = 'Stop'; $script:bad = 0
$P = "$env:LOCALAPPDATA\Programs"; $New = "$P\1time"; $Old = "$P\Zaizuo"; $Menu = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs"; $Desk = [Environment]::GetFolderPath('Desktop')
$Un = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'; $Run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$Data = "$env:APPDATA\1time"; $OldData = "$env:APPDATA\在做"
function Ok($what, $yes) { "$(if ($yes) { '✓' } else { $script:bad = 1; '✗ 不对：' }) $what" }
function Install { $t = Get-Date; $q = Start-Process $Setup '/S' -PassThru -Wait; Ok "安装程序正常结束（$([int]((Get-Date) - $t).TotalSeconds) 秒）" ($q.ExitCode -eq 0) }
function Stop-App { Get-Process 1time -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1 }
function Open-App { Start-Process "$New\1time.exe"; foreach ($i in 1..40) { Start-Sleep -Milliseconds 500; if (Test-Path "$Data\data.json") { break } }; Start-Sleep 2; Ok '打开后在运行' ([bool](Get-Process 1time -ErrorAction SilentlyContinue)) }
function Count-Records { $j = Get-Content "$Data\data.json" -Raw -Encoding UTF8 | ConvertFrom-Json; $j.sessions.Count }

'—— 从早先的“在做”升级'
Stop-App; Remove-Item Env:ONETIME_DATA, Env:ONETIME_OPEN -ErrorAction SilentlyContinue
foreach ($d in $Data, $OldData, $New, $Old) { if (Test-Path $d) { throw "这台机器上已经有 $d，不是干净的测试环境，停下" } }
New-Item -ItemType Directory $Old | Out-Null; Set-Content "$Old\Zaizuo.exe" 'old'
$sh = New-Object -ComObject WScript.Shell; Set-Content "$Menu\在做.lnk" 'old'; Set-Content "$Desk\在做.lnk" 'old'
New-Item "$Un\Zaizuo" -Force | Out-Null; if (-not (Test-Path $Run)) { New-Item $Run -Force | Out-Null }; Set-ItemProperty $Run Zaizuo "$Old\Zaizuo.exe"
node test/sample.js $OldData apple; $h = (Get-FileHash "$OldData\data.json").Hash
Install
Ok '程序装好了' (Test-Path "$New\1time.exe")
foreach ($d in $Menu, $Desk) { $l = "$d\1time.lnk"; Ok "快捷方式 $l" ((Test-Path $l) -and $sh.CreateShortcut($l).TargetPath -eq "$New\1time.exe") }
Ok '“设置 → 应用”里能看到' ((Get-ItemProperty "$Un\1time").DisplayName -eq '1time')
Ok '旧程序、旧快捷方式、旧卸载项都清掉了' (-not ((Test-Path $Old) -or (Test-Path "$Menu\在做.lnk") -or (Test-Path "$Desk\在做.lnk") -or (Test-Path "$Un\Zaizuo")))
$r = Get-ItemProperty $Run; Ok '开机启动换成了新的' ($r.'1time' -eq "$New\1time.exe" -and -not $r.Zaizuo)
Open-App
$n = Count-Records; Ok "旧记录接过来了（$n 段）" ($n -gt 20 -and (Get-FileHash "$Data\data.v1.json").Hash -eq $h -and -not (Test-Path $OldData)) # 换成新格式前，旧文件会原样留一份 data.v1.json

'—— 软件开着时覆盖安装'
Install; Ok '新程序在' (Test-Path "$New\1time.exe"); Open-App; Ok "记录还在（$(Count-Records) 段）" ((Count-Records) -ge $n)

'—— 卸载'
Start-Process "$New\uninstall.exe" '/S' -Wait; foreach ($i in 1..20) { if (-not (Test-Path $New)) { break }; Start-Sleep -Milliseconds 500 }
Ok '程序删掉了' (-not (Test-Path $New)); Ok '没有还在运行的' (-not (Get-Process 1time -ErrorAction SilentlyContinue))
Ok '快捷方式和卸载项删掉了' (-not ((Test-Path "$Menu\1time.lnk") -or (Test-Path "$Desk\1time.lnk") -or (Test-Path "$Un\1time")))
$r = Get-ItemProperty $Run; Ok '开机启动项删掉了' (-not $r.'1time')
Ok "记录留着（$(Count-Records) 段）" ((Count-Records) -ge $n)
exit $script:bad
