#!/bin/bash
# 在真的 Mac 上跑：开软件、移鼠标、点、打字、拖、截图
APP="$1"; OUT="$2"; D=/tmp/1time-data; mkdir -p "$OUT"
sw_vers; system_profiler SPDisplaysDataType | grep -i resolution
read W H < <(osascript -e 'tell application "Finder" to get bounds of window of desktop' | awk -F', ' '{print $3, $4}'); echo "屏幕 $W x $H"
node test/sample.js $D apple; open -a TextEdit; sleep 3
T0=$(node -e 'console.log(Date.now())'); ONETIME_DATA=$D "$APP/Contents/MacOS/1time" > "$OUT/log.txt" 2>&1 & PID=$!
node test/ready.js $D; sleep 3; ps -p $PID || { echo 启动失败; cat "$OUT/log.txt"; exit 1; }
shot() { screencapture -x "$OUT/$1.png"; }
front() { osascript -e 'tell application "System Events" to get name of first process whose frontmost is true' 2>&1; }
VF=$(osascript -l JavaScript -e 'ObjC.import("AppKit"); var s=$.NSScreen.mainScreen, v=s.visibleFrame, f=s.frame; [v.origin.x+v.size.width, f.size.height-v.origin.y].join(" ")'); read R B <<< "$VF"; echo "可用区右下角 $R $B"
X=$((R-60)); Y=$((B-30)); away() { cliclick m:300,300; sleep 1; }
echo "前台：$(front)"; shot 01-pill
cliclick m:$((X-200)),$((Y-200)) w:200 m:$X,$Y; sleep 1; shot 02-open; echo "展开后前台：$(front)"
# 面板高 142+74+9*42+14=608，第 k 行中心
row() { echo $((B-10-608+63+42*($1-1)+21)); }
cliclick m:$((R-250)),$(row 2) w:200 c:.; sleep 1; node test/show.js $D 点第2行 a2 || BAD=1; shot 03-switched; echo "点击后前台：$(front)"
# 第 4 行的“同时做”，面板没收起，接着点，两件都亮
cliclick m:$((R-250)),$(row 4) w:200 m:$((R-79)),$(row 4) w:200 c:.; sleep 1; node test/show.js $D 第4行同时做 a2+a4 || BAD=1; shot 03-parallel
away; cliclick m:$((X-200)),$((Y-200)) w:100 m:$X,$Y w:800 m:$((R-83)),$((B-10-608+23)) w:300; shot 04-tools
cliclick c:.; sleep 1; cliclick t:hello; sleep 0.5; shot 05-typing; cliclick kp:return; sleep 0.4; cliclick t:second kp:return; sleep 0.5; cliclick kp:esc; sleep 0.5; node test/show.js $D 连加两件; echo "打字后前台：$(front)"
away
for t in code pixel paper; do pkill -x 1time; sleep 1; node test/sample.js $D $t; ONETIME_DATA=$D "$APP/Contents/MacOS/1time" >> "$OUT/log.txt" 2>&1 & node test/ready.js $D; sleep 3; cliclick m:$((X-150)),$((Y-150)) w:100 m:$X,$Y; sleep 1; shot 06-$t; away; done
# 安排到点：自动换过去、弹出提醒，点“先不换”退回原来那件
pkill -x 1time; sleep 1; PLAN_IN=25 node test/sample.js $D apple; T1=$(($(date +%s)+25)); ONETIME_DATA=$D "$APP/Contents/MacOS/1time" >> "$OUT/log.txt" 2>&1 & node test/ready.js $D; while [ $(date +%s) -lt $((T1+3)) ]; do sleep 0.5; done; shot 06-plan; node test/show.js $D 到点自动换 a1 || BAD=1; echo "提醒时前台：$(front)"
cliclick m:$((R-49)),$((B-39)) w:300 c:.; sleep 1; node test/show.js $D 点不换 a3 || BAD=1; away
pkill -x 1time; sleep 1; node test/sample.js $D paper; ONETIME_DATA=$D "$APP/Contents/MacOS/1time" >> "$OUT/log.txt" 2>&1 & node test/ready.js $D; sleep 3
# 拖到左上角
cliclick m:$((X-150)),$((Y-150)) w:120 m:$X,$((Y-6)) w:70 dd:$X,$((Y-6)); for i in $(seq 1 12); do cliclick dm:$((X-(X-120)*i/12)),$((Y-(Y-60)*i/12)); done; cliclick du:120,60; sleep 1; node test/show.js $D 拖到左上; shot 07-dragged; cliclick m:300,400 w:200 m:$(node -e 'const p=JSON.parse(require("fs").readFileSync("/tmp/1time-data/data.json")).prefs;console.log((p.dx+60)+","+(p.dy+30+20))'); sleep 1; shot 08-topleft; away
pkill -x 1time; sleep 1
# 日历
for t in apple pixel code paper; do node test/sample.js $D $t; ONETIME_OPEN=1 ONETIME_DATA=$D "$APP/Contents/MacOS/1time" >> "$OUT/log.txt" 2>&1 & node test/ready.js $D; for i in 1 2 3 4 5 6 7 8 9 10; do sleep 2; shot 09-main-$t; node test/painted.js "$OUT/09-main-$t.png" > $D/painted.txt && break; done; echo "[$t] $(cat $D/painted.txt)"; grep -q 不对 $D/painted.txt && BAD=1; [ $t != paper ] && pkill -x 1time && sleep 1; done
# 英文界面
pkill -x 1time; sleep 1; node test/sample.js $D apple en; ONETIME_OPEN=1 ONETIME_DATA=$D "$APP/Contents/MacOS/1time" >> "$OUT/log.txt" 2>&1 & node test/ready.js $D; for i in 1 2 3 4 5 6; do sleep 2; shot 10-en-main; node test/painted.js "$OUT/10-en-main.png" > $D/painted.txt && break; done; echo "[英文] $(cat $D/painted.txt)"; grep -q 不对 $D/painted.txt && BAD=1
pkill -x 1time; sleep 1; ONETIME_DATA=$D "$APP/Contents/MacOS/1time" >> "$OUT/log.txt" 2>&1 & sleep 5; cliclick m:$((X-150)),$((Y-150)) w:100 m:$X,$Y; sleep 1; shot 10-en-bar; away
# 动画录像和占用
pkill -x 1time; sleep 1; node test/sample.js $D apple; ONETIME_DATA=$D "$APP/Contents/MacOS/1time" & PID=$!; node test/ready.js $D; sleep 4
echo "空转占用："; ps -axo pid,rss,%cpu,comm | grep -E "MacOS/1time|WebKit" | grep -v grep; A=$(ps -p $PID -o cputime=); sleep 20; echo "20 秒里主进程用的 CPU 时间：$A → $(ps -p $PID -o cputime=)"
(screencapture -x -V 7 "$OUT/anim.mov" &) ; sleep 2; for i in 1 2 3; do cliclick m:$((X-200)),$((Y-200)) w:50 m:$X,$Y; sleep 0.7; cliclick m:300,300; sleep 0.7; done; sleep 4
cat "$OUT/log.txt"
exit ${BAD:-0}
