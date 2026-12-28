// 打印存档里的当前状态：node test/show.js 目录 标记
const d = JSON.parse(require('fs').readFileSync(require('path').join(process.argv[2], 'data.json')));
console.log(`[${process.argv[3]}] 当前=${(d.live || [d.current]).map((v) => v.id).join('+')} 风格=${d.prefs.theme} 位置=${d.prefs.side}/${d.prefs.vside} 事项=${d.activities.filter((a) => !a.archived).map((a) => a.name).join('、')}`);
