const test = require('node:test');
const eq = require('node:assert').deepStrictEqual;
const Store = require('../src/store.js');
const M = 60e3, T = +new Date(2026, 11, 28, 9, 0);
const at = (m) => T + m * M;
const fresh = () => new Store(null, T, ['甲', '乙', '丙']);
const line = (s) => s.d.sessions.map((v) => [v.id, (v.s - T) / M, (v.e - T) / M]);
const lives = (s) => s.d.live.map((c) => [c.id, (c.s - T) / M]);
const cur = (s) => { eq(s.d.live.length, 1); return lives(s)[0]; };
const stay = (s, a, b) => { for (let m = a; m <= b; m++) s.beat(at(m)); };
const sane = (s) => {
  const end = {}, now = Infinity, all = s.d.sessions.concat(s.d.live.map((c) => ({ ...c, e: now })));
  for (const v of s.d.sessions) if (!(v.e - v.s >= 1000)) throw Error('倒置或太短');
  for (const v of all) { if (v.s < (end[v.id] ?? -Infinity)) throw Error('同一件事自己重叠'); end[v.id] = v.e; }
  const busy = Store.union(all);
  for (const v of all) if (v.id === 'idle' && busy.some(([a, b]) => a < v.e && b > v.s)) throw Error('空闲盖住了记录');
  if (!s.d.live.length || (s.d.live.length > 1 && s.doing('idle'))) throw Error('正在做的不对');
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
test('补记、清除、撤销', () => {
  const s = fresh();
  s.switchTo('a1', at(0) + 20000); s.switchTo('a2', at(60));
  s.paint(at(20), at(30), 'a3', at(90));
  eq(line(s).slice(1), [['a1', 20 / 60, 60], ['a3', 20, 30]]); // 重叠就是同时做，原来的不动
  s.undo(); eq(line(s).length, 2);
  s.paint(at(70), at(80), 'a1', at(90));
  eq(line(s).slice(-1), [['a1', 70, 80]]); eq(cur(s), ['a2', 60]); sane(s);
  s.erase('a1', at(70), at(90)); eq(line(s).length, 2); s.erase('a2', at(60), at(90)); eq(cur(s), ['a2', 90]); sane(s);
});
test('正在做的整段改成别的事', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); s.reassign('a1', at(10), 'a2', at(50)); eq(cur(s), ['a2', 10]);
});
test('不能写到未来', () => {
  const s = fresh();
  s.paint(at(-60), at(500), 'a1', at(5)); eq(line(s), [['a1', -60, 5]]); sane(s);
});
test('删除正在做的事：转为空闲，历史还在', () => {
  const s = fresh();
  s.switchTo('a1', at(10)); s.archive('a1', at(20)); eq(cur(s), ['idle', 20]); eq(line(s)[1], ['a1', 10, 20]);
});
test('随机操作 20000 次，规则始终成立，别的事的记录不会被动到', () => {
  const s = fresh(); let t = T, r = 7; const R = (n) => (r = (r * 48271) % 2147483647) % n;
  const ids = ['a1', 'a2', 'a3', 'idle'], sum = (id) => Store.totals(s.d, 0, 1e15, t)[id] || 0;
  for (let i = 0; i < 20000; i++) {
    t += R(20) * 30e3 + R(5000); const id = ids[R(4)], k = R(9), l = s.d.sessions, x = l.length ? l[R(l.length)] : null;
    if (k < 2) s.switchTo(id, t); else if (k < 4) s.toggle(id, t); else if (k === 4) s.beat(t);
    else if (k === 5) { const b = ids.slice(0, 3).map(sum); s.paint(t - R(400) * M, t - R(200) * M, id, t); ids.slice(0, 3).forEach((v, n) => { if (sum(v) < b[n]) throw Error('补记弄丢了 ' + v); }); }
    else if (k === 6) s.answerGap(id, t);
    else if (k === 7 && x) { if (R(3)) s.reassign(x.id, x.s, id, t, R(2)); else s.erase(x.id, x.s, t); }
    else if (x) { const c = s.d.live[0], q = R(4) ? x : c; s.retime(q.id, q.s, q.s + (R(80) - 40) * M, (q.e ?? t) + (R(80) - 40) * M, t); }
    sane(s); if (i % 50 === 0) s.d.sessions = s.d.sessions.slice(-40);
  }
});
test('同时做：加一件、停一件，另一件不受影响', () => {
  const s = fresh(); s.switchTo('a1', at(10)); s.toggle('a2', at(20)); eq(lives(s), [['a1', 10], ['a2', 20]]);
  s.toggle('a1', at(50)); eq(cur(s), ['a2', 20]); eq(line(s), [['idle', 0, 10], ['a1', 10, 50]]);
  s.toggle('a2', at(60)); eq(cur(s), ['idle', 60]); eq(line(s).at(-1), ['a2', 20, 60]); sane(s);
  const l = Store.slices(s.d, T, at(60), at(60));
  eq(Store.totals(s.d, T, at(60), at(60)), { idle: 10 * M, a1: 40 * M, a2: 40 * M }); eq(Store.real(l), 50 * M); eq(Store.together(l), 30 * M);
});
test('同时做着几件时点一件：只留这一件', () => {
  const s = fresh(); s.switchTo('a1', at(10)); s.toggle('a2', at(20)); s.switchTo('a2', at(30)); eq(cur(s), ['a2', 20]); eq(line(s)[1], ['a1', 10, 30]);
  s.toggle('a1', at(40)); s.switchTo('a3', at(50)); eq(cur(s), ['a3', 50]); eq(line(s).slice(1), [['a1', 10, 30], ['a2', 20, 50], ['a1', 40, 50]]); sane(s);
  s.toggle('a1', at(60)); s.switchTo('idle', at(70)); eq(cur(s), ['idle', 70]); sane(s);
});
test('同时做也能点错马上改', () => {
  const s = fresh(); s.switchTo('a1', at(10)); s.toggle('a2', at(20)); s.toggle('a2', at(20) + 2000); eq(cur(s), ['a1', 10]); eq(line(s).length, 1);
  s.toggle('a1', at(30)); s.toggle('a1', at(30) + 2000); eq(cur(s), ['a1', 10]); eq(line(s).length, 1); sane(s);
});
test('同时做着两件时离开：两件都停在离开那一刻，回来接着', () => {
  const s = fresh(); s.switchTo('a1', at(10)); s.toggle('a2', at(20)); stay(s, 20, 30); eq(s.beat(at(150)), true);
  eq(s.d.gap, { s: at(30), e: at(150) }); eq(lives(s), [['a1', 150], ['a2', 150]]);
  stay(s, 151, 152); s.beat(at(200)); eq(s.d.gap, { s: at(30), e: at(200) }); eq(lives(s), [['a1', 200], ['a2', 200]]);
  s.answerGap('a1', at(200)); eq(lives(s), [['a1', 10], ['a2', 200]]); sane(s);
});
test('拖边缘不会抹掉别的记录；同时开始的另一件不跟着动', () => {
  const s = fresh(); s.switchTo('a1', at(10)); s.switchTo('a2', at(40)); s.switchTo('a3', at(60));
  s.retime('a2', at(40), at(5), at(60), at(90)); eq(line(s), [['idle', 0, 5], ['a2', 5, 60], ['a1', 10, 40]]); s.undo();
  s.paint(at(40), at(50), 'a3', at(90)); s.retime('a2', at(40), at(45), at(60), at(90));
  eq(line(s).slice(1), [['a1', 10, 40], ['a3', 40, 50], ['a2', 45, 60]]); sane(s);
});
test('那段时间其实两件一起做', () => {
  const s = fresh(); s.switchTo('a1', at(10)); s.switchTo('a2', at(40));
  s.reassign('a1', at(10), 'a3', at(50), true); eq(line(s).slice(1), [['a1', 10, 40], ['a3', 10, 40]]);
  s.reassign('a2', at(40), 'a1', at(50), true); eq(lives(s), [['a1', 10], ['a2', 40]]); sane(s);
});
test('并排画的列', () => {
  const l = Store.lanes([{ id: 'a', s: 0, e: 60 * M }, { id: 'b', s: 10 * M, e: 30 * M }, { id: 'c', s: 30 * M, e: 50 * M }, { id: 'd', s: 60 * M, e: 90 * M }]);
  eq(l.map((v) => [v.id, v.at, v.of]), [['a', 0, 2], ['b', 1, 2], ['c', 1, 2], ['d', 0, 1]]);
});
test('误点几秒又点回来：日历上还是一块，改的时候也当一块，记录不丢', () => {
  const s = fresh(), t = (m, x) => at(m) + x * 1000; s.switchTo('a1', at(10)); s.switchTo('a2', at(40)); s.switchTo('a1', t(40, 7)); s.switchTo('a3', at(60));
  eq(s.d.sessions.filter((v) => v.id !== 'idle').length, 3); const r = Store.runs(s.d.sessions).filter((v) => v.id === 'a1'); eq(r.map((v) => [v.s, v.e]), [[at(10), at(60)]]);
  eq(s.retime('a1', at(10), at(5), at(60), at(90)), true); eq(line(s).filter((v) => v[0] === 'a1'), [['a1', 5, 60]]); eq(s.d.sessions.some((v) => v.id === 'a2'), true); s.undo();
  s.reassign('a1', at(10), 'a3', at(90)); eq(s.d.sessions.some((v) => v.id === 'a1'), false); eq(cur(s), ['a3', 10]); s.undo();
  s.erase('a1', at(10), at(90)); eq(s.d.sessions.some((v) => v.id === 'a1'), false); eq(s.d.sessions.some((v) => v.id === 'a2'), true); sane(s);
});
test('正在做的这件：误点几秒又回来，时间接着算；停过一分钟以上就重新算', () => {
  const s = fresh(); s.switchTo('a1', at(10)); s.switchTo('a2', at(40)); s.switchTo('a1', at(40) + 7000); eq(Store.since(s.d, s.d.live[0]), at(10));
  eq(Store.runs(Store.all(s.d, at(50))).filter((v) => v.id === 'a1').map((v) => [v.s, v.e, v.live]), [[at(10), at(50), true]]);
  s.retime('a1', at(10), at(5), 0, at(50)); eq(cur(s), ['a1', 5]); s.undo();
  s.switchTo('a2', at(60)); s.switchTo('a1', at(62)); eq(Store.since(s.d, s.d.live[0]), at(62)); sane(s);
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
  s.retime('a2', at(40), at(35), at(50), at(90));
  eq(line(s), [['idle', 0, 10], ['a1', 10, 35], ['a2', 35, 50]]); eq(cur(s), ['a3', 50]);
  s.undo(); eq(line(s), [['idle', 0, 10], ['a1', 10, 40], ['a2', 40, 60]]); eq(cur(s), ['a3', 60]);
  s.retime('a3', at(60), at(55), 0, at(90)); eq(cur(s), ['a3', 55]); eq(line(s)[2], ['a2', 40, 55]);
  s.retime('a3', at(55), at(70), 0, at(90)); eq(cur(s), ['a3', 70]); eq(line(s)[2], ['a2', 40, 70]); sane(s);
});
test('旧数据能直接打开，记录一条不少', () => {
  const s = new Store({ activities: [{ id: 'a1', name: '甲' }, { id: 'a2', name: '乙' }, { id: 'idle', name: '空闲' }], sessions: [{ id: 'a1', s: at(0), e: at(5) }], current: { id: 'a2', s: at(5) }, gap: null, seen: at(6) }, at(6));
  eq(s.d.activities.map((a) => a.color), [1, 2, 0]); eq(s.d.sessions.length, 1); eq(cur(s), ['a2', 5]); eq('current' in s.d, false);
});
test('同时做时，各种统计口径都等于实际过去的时间', () => {
  const s = fresh(); let t = T, r = 5; const R = (n) => (r = (r * 48271) % 2147483647) % n, near = (a, b) => { if (Math.abs(a - b) > 1) throw Error(`${a} ≠ ${b}`); };
  for (let i = 0; i < 400; i++) { t += (4 + R(9000)) * 1000; s.d.seen = t; const id = ['a1', 'a2', 'a3', 'idle'][R(4)]; if (R(2)) s.switchTo(id, t); else s.toggle(id, t); }
  const a = Store.rangeStart('month', T), b = Store.shift('month', a, 1), l = Store.slices(s.d, a, b, t + 1000);
  const sum = (o) => Object.values(o).reduce((x, y) => x + y, 0), w = Store.weigh(l), total = Store.real(l);
  const edges = []; for (let d = a; d <= b; d = Store.addDays(d, 1)) edges.push(d);
  near(Store.bucket(w, edges).reduce((x, o) => x + sum(o), 0), total); near(Store.byHour(w).reduce((x, o) => x + sum(o), 0), total);
  const each = Store.totals(s.d, a, b, t + 1000); delete each.idle; if (!(sum(each) > total)) throw Error('应当有同时做的');
});

test('记录每改一次 rev 就变，撤销也算；没改成就不变', () => {
  const s = fresh(), r = [s.rev];
  s.switchTo('a1', at(0)); r.push(s.rev); s.switchTo('a1', at(1)); r.push(s.rev); s.toggle('a2', at(2)); r.push(s.rev); s.undo(); r.push(s.rev);
  eq(r, [0, 1, 1, 2, 3]); eq(lives(s), [['a1', 0]]);
});
