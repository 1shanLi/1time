// 生成一份示例数据，供自动检查用：node test/sample.js 目录 [风格] [zh|en]；PLAN_IN=25 会加一个 25 秒后开始的安排（a1，半小时）
const fs = require('fs'), path = require('path'), dir = process.argv[2], theme = process.argv[3] || 'apple', lang = process.argv[4] || 'zh';
const names = lang === 'en' ? ['Write proposal', 'Learn Spanish', 'Fix website', 'Sort and archive old files', 'Prepare the talk for next month', 'Workout', 'Reading', 'Chores', 'Idle']
  : ['写方案', '学英语', '改网站', '整理资料和归档旧文件', '准备下个月的分享和演示', '运动', '读书', '家务', '空闲'];
const ids = names.map((_, i) => (i === 8 ? 'idle' : 'a' + (i + 1))), now = Date.now(), day0 = new Date(); day0.setHours(0, 0, 0, 0);
const sessions = []; let k = 7;
for (let d = 6; d >= 0; d--) {
  let t = +day0 - d * 864e5 + 9 * 36e5; const end = Math.min(+day0 - d * 864e5 + 22 * 36e5, now - 40 * 6e4);
  while (t < end) { k = (k * 31 + 11) % 101; const e = Math.min(end, t + (12 + k) * 6e4); sessions.push({ id: ids[k % 9], s: t, e }); t = e; }
}
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'data.json'), JSON.stringify({ version: 1, activities: names.map((name, i) => ({ id: ids[i], name, color: i === 8 ? 0 : i + 1 })), sessions, current: { id: 'a3', s: now - 38 * 6e4 }, gap: null, seen: now, plans: process.env.PLAN_IN ? [{ id: 'a1', s: now + process.env.PLAN_IN * 1000, e: now + process.env.PLAN_IN * 1000 + 18e5 }] : [], prefs: { side: 'right', dx: 10, vside: 'bottom', dy: 10, theme, lang } }));
