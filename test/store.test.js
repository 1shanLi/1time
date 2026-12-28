const test = require('node:test');
const eq = require('node:assert').deepStrictEqual;
const Store = require('../src/store.js');
const M = 60e3, T = +new Date(2026, 11, 28, 9, 0);
const at = (m) => T + m * M;
const fresh = () => new Store(null, T, ['甲', '乙', '丙']);
const line = (s) => s.d.sessions.map((v) => [v.id, (v.s - T) / M, (v.e - T) / M]);
const cur = (s) => [s.d.current.id, (s.d.current.s - T) / M];
const stay = (s, a, b) => { for (let m = a; m <= b; m++) s.beat(at(m)); };
const sane = (s) => {
  let p = -Infinity;
  for (const v of s.d.sessions) { if (v.s < p || v.e <= v.s) throw Error('重叠或倒置'); p = v.e; }
  if (s.d.current.s < p) throw Error('当前段与历史重叠');
};

test('切换：上一件自动结束，下一件自动开始', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); s.switchTo('a2', at(40));
  eq(line(s), [['idle', 0, 10], ['a1', 10, 40]]); eq(cur(s), ['a2', 40]);
});
test('点错后马上改，不留碎片', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); s.switchTo('a2', at(40)); s.switchTo('a1', at(40) + 2000);
  eq(line(s), [['idle', 0, 10]]); eq(cur(s), ['a1', 10]);
});
test('离开后回答，时间补给选中的事，当前的事继续', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); stay(s, 10, 30); eq(s.beat(at(150)), true);
  eq(s.d.gap, { s: at(30), e: at(150) });
  s.answerGap('a3'); eq(line(s), [['idle', 0, 10], ['a1', 10, 30], ['a3', 30, 150]]); eq(cur(s), ['a1', 150]);
});
test('离开时其实还在做同一件事，连成一段', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); stay(s, 10, 30); s.beat(at(150)); s.answerGap('a1');
  eq(line(s), [['idle', 0, 10]]); eq(cur(s), ['a1', 10]);
});
test('合盖期间短暂自醒，只问一次', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); stay(s, 10, 30); stay(s, 100, 102); s.beat(at(200));
  eq(s.d.gap, { s: at(30), e: at(200) }); eq(line(s), [['idle', 0, 10], ['a1', 10, 30]]); eq(cur(s), ['a1', 200]); sane(s);
});
test('本来就空闲，睡一夜不打扰', () => {
  const s = fresh();
  eq(s.beat(at(600)), false); eq(s.d.gap, null); eq(cur(s), ['idle', 0]);
});
test('短暂中断不算离开', () => {
  const s = fresh();
  s.switchTo('a1', at(1)); s.beat(at(2)); eq(s.beat(at(9)), false); eq(cur(s), ['a1', 1]);
});
test('改中间一段、清除、撤销', () => {
  const s = fresh();
  s.switchTo('a1', at(0) + 20000); s.switchTo('a2', at(60));
  s.paint(at(20), at(30), 'a3', at(90));
  eq(line(s).slice(1), [['a1', 20 / 60, 20], ['a3', 20, 30], ['a1', 30, 60]]);
  s.undo(); eq(line(s).length, 2);
  s.paint(at(70), at(80), 'a1', at(90));
  eq(line(s).slice(-2), [['a2', 60, 70], ['a1', 70, 80]]); eq(cur(s), ['a2', 80]); sane(s);
});
test('正在做的整段改成别的事', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); s.reassign(at(10), 'a2', at(50)); eq(cur(s), ['a2', 10]);
});
test('不能写到未来', () => {
  const s = fresh();
  s.paint(at(-60), at(500), 'a1', at(5)); eq(line(s), [['a1', -60, 5]]); sane(s);
});
test('删除正在做的事：转为空闲，历史还在', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); s.archive('a1', at(20)); eq(cur(s), ['idle', 20]); eq(line(s)[1], ['a1', 10, 20]);
});
test('随机操作 20000 次，时间线始终不重叠、总时长守恒', () => {
  const s = fresh(); let t = T, r = 7; const R = (n) => (r = (r * 48271) % 2147483647) % n;
  const ids = ['a1', 'a2', 'a3', 'idle'];
  for (let i = 0; i < 20000; i++) {
    t += R(20) * 30e3; const id = ids[R(4)];
    const k = R(6);
    if (k < 2) s.switchTo(id, t); else if (k === 2) s.beat(t);
    else if (k === 3) s.paint(t - R(400) * M, t - R(200) * M, R(5) ? id : null, t);
    else if (k === 4) s.answerGap(id); else if (s.d.sessions.length) s.reassign(s.d.sessions[R(s.d.sessions.length)].s, id, t);
    sane(s); if (i % 50 === 0) s.d.sessions = s.d.sessions.slice(-40);
  }
});
test('跨零点按天拆分统计', () => {
  const s = fresh(); const d = Store.addDays(Store.dayStart(T), 1);
  s.switchTo('a1', d - 30 * M);
  eq(Store.totals(s.d, d, Store.addDays(d, 1), d + 45 * M).a1, 45 * M);
});

test('按秒记：10 秒的一段也留下', () => {
  const s = fresh(); s.switchTo('a1', T + 5000); s.switchTo('a2', T + 15000); s.switchTo('a3', T + 48000);
  eq(s.d.sessions.map((v) => [v.id, v.e - v.s]), [['idle', 5000], ['a1', 10000], ['a2', 33000]]);
  eq(Store.dur(33000), '0:00:33');
});
test('改起止时间：往里缩由相接的补上，往外伸盖住相邻的', () => {
  const s = fresh(); s.switchTo('a1', at(10)); s.switchTo('a2', at(40)); s.switchTo('a3', at(60));
  s.retime(at(40), at(35), at(50), at(90));
  eq(line(s), [['idle', 0, 10], ['a1', 10, 35], ['a2', 35, 50]]); eq(cur(s), ['a3', 50]);
  s.undo(); eq(line(s), [['idle', 0, 10], ['a1', 10, 40], ['a2', 40, 60]]); eq(cur(s), ['a3', 60]);
  s.retime(at(60), at(55), 0, at(90)); eq(cur(s), ['a3', 55]); eq(line(s)[2], ['a2', 40, 55]);
  s.retime(at(55), at(70), 0, at(90)); eq(cur(s), ['a3', 70]); eq(line(s)[2], ['a2', 40, 70]); sane(s);
});
test('旧数据没有颜色也能打开，记录一条不少', () => {
  const s = new Store({ activities: [{ id: 'a1', name: '甲' }, { id: 'a2', name: '乙' }, { id: 'idle', name: '空闲' }], sessions: [{ id: 'a1', s: at(0), e: at(5) }], current: { id: 'a2', s: at(5) }, gap: null, seen: at(6) }, at(6));
  eq(s.d.activities.map((a) => a.color), [1, 2, 0]); eq(s.d.sessions.length, 1);
});
test('各种统计口径加起来都等于同一个总数', () => {
  const s = fresh(); let t = T, r = 5; const R = (n) => (r = (r * 48271) % 2147483647) % n;
  for (let i = 0; i < 400; i++) { t += (4 + R(9000)) * 1000; s.d.seen = t; s.switchTo(['a1', 'a2', 'a3', 'idle'][R(4)], t); }
  const a = Store.rangeStart('month', T), b = Store.shift('month', a, 1), l = Store.slices(s.d, a, b, t + 1000);
  const sum = (o) => Object.values(o).reduce((x, y) => x + y, 0), total = l.reduce((x, v) => x + v.e - v.s, 0);
  const edges = []; for (let d = a; d <= b; d = Store.addDays(d, 1)) edges.push(d);
  eq(Store.bucket(l, edges).reduce((x, o) => x + sum(o), 0), total);
  eq(Store.byHour(l).reduce((x, o) => x + sum(o), 0), total);
  eq(Store.byTask(l).reduce((x, o) => x + o.ms, 0), total);
  eq(sum(Store.totals(s.d, a, b, t + 1000)), total);
  eq(Store.byLength(l).reduce((x, o) => x + o.n, 0), l.length);
});
