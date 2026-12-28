// 等软件真的跑起来再往下点：示例数据是旧格式，软件启动好后会存成带 live 的新格式。机器慢时固定等几秒不够
const fs = require('fs'), f = require('path').join(process.argv[2], 'data.json'), t0 = Date.now();
(function look() {
  let ok = false; try { ok = !!JSON.parse(fs.readFileSync(f)).live; } catch {}
  if (ok) return console.log(`启动用了 ${((Date.now() - t0) / 1000).toFixed(1)} 秒`);
  if (Date.now() - t0 > 60e3) { console.log('等了 60 秒还没启动好'); process.exitCode = 1; return; }
  setTimeout(look, 200);
})();
