// 统计：只留能帮着做决定的。时间花在哪、比上一段多了少了、哪些事没碰、每天多少、几点在做。
// 数字跟日历出自同一份记录，空闲不算。
const HR = 3600e3;

const hoursText = (h) => (h < 1 ? Math.round(h * 60) + L(' 分', 'm') : (h % 1 ? h.toFixed(1) : h) + L(' 时', 'h'));
function niceTop(ms) { // 纵轴取整
  const h = Math.max(ms / HR, 1 / 60);
  for (const s of [1 / 60, 5 / 60, 10 / 60, 15 / 60, 0.5, 1, 2, 3, 4, 5, 10, 20, 25, 50, 100, 200, 500]) if (h / s <= 4) return { step: s, top: Math.ceil(h / s - 1e-9) * s };
  return { step: 1000, top: Math.ceil(h / 1000) * 1000 };
}

// 柱子：每格 { 事: 毫秒 }。只画总量、只用一个颜色，各件事的份额在排行里，停上去也能看明细
const TONE = () => (only ? K(only) : 'kall');
function bars(cells, labels, { height = 190, full, tips, today = -1, click } = {}) {
  const order = st.activities.map((a) => a.id).filter((i) => i !== IDLE), max = Math.max(...cells.map(sumOf), 0), { step, top } = niceTop(max);
  const plot = el('div', 'plot'); plot.style.height = height + 'px';
  for (let v = 0; v <= top + 1e-9; v += step) { const l = el('div', 'line' + (v ? '' : ' zero'), el('span', '', v ? hoursText(+v.toFixed(3)) : '0')); l.style.bottom = (v / top) * 100 + '%'; plot.append(l); }
  cells.forEach((c, i) => {
    const s = el('div', 'stack');
    const sum = sumOf(c); if (sum >= 1000) { const b = el('i', TONE()); b.style.height = Math.max(1, (sum / HR / top) * 100) + '%'; s.append(b); }
    const col = el('div', 'colm', s), o = full ? Store.bucket(full[i], [0, 1e15])[0] : c; // 提示里每件事写全长，柱子高度是实际时间
    col.onpointermove = (e) => tip(e.clientX, e.clientY, [el('b', '', tips(i)), ...(sum ? order.filter((id) => o[id] >= 1000).sort((x, y) => o[y] - o[x]).map((id) => tipLine(id, o[id])) : [el('div', '', L('没有记录', 'No records'))]), ...(Object.keys(o).length > 1 ? [el('div', '', el('span', '', L('实际一共', 'Actual total')), el('span', 'num', dur(sum)))] : [])]);
    col.onpointerleave = () => tip();
    if (click) col.onclick = () => { tip(); click(i); };
    plot.append(col);
  });
  return el('div', '', plot, el('div', 'xs', ...labels.map((t, i) => el('span', i === today ? 'is' : '', t))));
}

function yearMap(cells, days, now) {
  const k = TONE(), max = Math.max(...cells.map(sumOf)), box = el('div', 'year ' + k), lv = (v) => (v <= 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  let col = 0, m = -1;
  days.forEach((d, i) => {
    const w = (new Date(d).getDay() + 6) % 7; if (i === 0 || w === 0) col++;
    if (new Date(d).getMonth() !== m && (w === 0 || i === 0)) { m = new Date(d).getMonth(); const t = el('span', 'm', MON[m]); t.style.gridColumn = col; box.append(t); }
    const v = sumOf(cells[i]), c = el('div', 'c l' + lv(v)); c.style.gridColumn = col; c.style.gridRow = w + 2;
    if (d <= now) { c.dataset.v = v; c.onpointermove = (e) => tip(e.clientX, e.clientY, [el('b', '', `${md(d)} ${WD[new Date(d).getDay()]}`), el('div', 'num', v ? dur(v) : L('没有记录', 'No records'))]); c.onpointerleave = () => tip(); c.onclick = () => { tip(); at = d; setView('day'); }; } else c.style.opacity = 0.4;
    box.append(c);
  });
  const sq = (n) => { const i = el('i'); i.className = 'c l' + n; return i; }, key = el('div', 'key lv year ' + k, L('少', 'Less'), ...[0, 1, 2, 3, 4].map(sq), L(`多，最多一天 ${long(max)}`, `More, busiest day ${long(max)}`));
  key.style.display = 'flex';
  return el('div', '', box, key);
}

// 每一块的标题，以及代码风格里前面那条“命令”
const HEADS = { top: ['时间花在哪', 'Where the time went'], idle: ['这段时间没碰的事', 'Not touched in this period'], day: ['每天的时间', 'Time per day'], month: ['每个月的时间', 'Time per month'], year: ['一年里的每一天', 'Every day of the year'], hour: ['在几点做事', 'Time of day'] };
const CMD = { top: 'top', idle: 'todo --idle', day: 'log --by-day', month: 'log --by-month', year: 'graph --year', hour: 'hist --hour' };
const part = (t, ...k) => { const h = el('h2', '', L(...HEADS[t])); h.dataset.cmd = CMD[t]; return el('div', 'part', h, ...k); };

// 每件事：多久，比上一段多了还是少了。点一件就只看它
function ranking(o, was, prev) {
  const ids = Object.keys(o).filter((id) => o[id] >= 1000).sort((a, b) => o[b] - o[a]), max = o[ids[0]], some = Object.keys(was).length > 0;
  return el('div', 'rank', ...ids.map((id) => {
    const bar = el('i', K(id)), d = o[id] - (was[id] || 0), r = el('button', '', sw(id), el('span', 'n', nameOf(id)), el('span', 'bar', bar), el('span', 'num', long(o[id])), some ? el('span', 'd', !was[id] ? L(`${prev}没做`, 'new') : Math.abs(d) < MIN ? L('持平', 'same') : `${L(d > 0 ? '多 ' : '少 ', d > 0 ? '+' : '−')}${long(Math.abs(d))}`) : null);
    bar.style.width = (o[id] / max) * 100 + '%'; r.title = L('只看这件事', 'Show only this one'); r.onclick = () => look(id);
    return r;
  }));
}
// 列表里有、这段时间却没做的：上次是什么时候
function untouched(o, now) {
  const last = {}; for (const v of Store.all(st, now)) last[v.id] = Math.max(last[v.id] || 0, v.e);
  const ids = st.activities.filter((v) => !v.archived && v.id !== IDLE && !(o[v.id] >= 1000)).map((v) => v.id).sort((a, b) => (last[a] || 0) - (last[b] || 0));
  const ago = (t) => { const n = Math.round((dayStart(now) - dayStart(t)) / DAY); return L(`上次是${n < 1 ? '今天' : n === 1 ? '昨天' : ` ${n} 天前`}`, n < 1 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`); };
  return ids.length ? el('div', 'rank rest', ...ids.map((id) => el('div', '', sw(id), el('span', 'n', nameOf(id)), el('span', 'd', last[id] ? ago(last[id]) : L('还没做过', 'never'))))) : null;
}

function drawStats() {
  const now = Date.now(), k = range(), a = from(), z = to(), isNow = now >= a && now < z, l = cut(a, z, now), w = Store.weigh(l), box = $('stats'), keepTop = box.scrollTop;
  const pick = el('div', 'seg pick', ...[['week', L('按周', 'Week')], ['month', L('按月', 'Month')], ['year', L('按年', 'Year')]].map(([v, t]) => { const b = el('button', v === k ? 'sel' : '', t); b.setAttribute('aria-pressed', v === k); b.onclick = () => { span = v; keep(); draw(); box.scrollTop = 0; }; return b; }));
  const top = (o, was, prev) => { const p = part('top', ranking(o, was, prev)); if (Object.keys(was).length) p.firstChild.append(el('span', 'vs', L(`跟${prev}${isNow ? '同一时刻' : ''}比`, `vs. ${prev}${isNow ? ' by now' : ''}`))); return p; };
  const o = Store.bucket(l, [0, 1e15])[0], was = Store.bucket(cut(shift(k, a, -1), isNow ? Math.min(a, shift(k, now, -1)) : a, now), [0, 1e15])[0], prev = prevName(k, isNow);
  const rest = isNow && !only ? untouched(o, now) : null, gone = rest && part('idle', rest), full = (p) => { p.classList.add('full'); return p; };
  if (!l.length) { box.replaceChildren(pick, el('div', 'part blank full', L(`${spanName()}还没有${only ? '这件事的' : ''}记录。`, `No records${only ? ' of this one' : ''} in this period yet.`)), ...(gone ? [full(gone)] : [])); return; }
  const days = []; for (let d = a; d < z; d = addDays(d, 1)) days.push(d);
  const yr = k === 'year', cols = yr ? Array.from({ length: 12 }, (_, i) => shift('month', a, i)) : days, cells = cols.map((d, i) => cut(d, cols[i + 1] || z, now));
  const label = (d, i) => (yr ? MON[i] : k === 'week' ? WD[new Date(d).getDay()] : i && (i + 1) % 5 ? '' : String(i + 1)), here = isNow ? cols.filter((d) => d <= now).length - 1 : -1;
  box.replaceChildren(...[pick,
    only ? null : gone ? top(o, was, prev) : full(top(o, was, prev)), gone,
    part(yr ? 'month' : 'day', bars(cells.map((c) => Store.bucket(Store.weigh(c), [0, 1e15])[0]), cols.map(label), { tips: (i) => (yr ? MON[i] : `${md(cols[i])} ${WD[new Date(cols[i]).getDay()]}`), full: cells, today: here, click: (i) => { at = cols[i]; setView(yr ? 'month' : 'day'); } })),
    part('hour', bars(Store.byHour(w), Array.from({ length: 24 }, (_, h) => (h % 3 ? '' : String(h))), { tips: (i) => `${i}:00 – ${i + 1}:00${L('，', ' · ')}${spanName()}${L('累计', '')}` })),
    yr ? full(part('year', yearMap(Store.bucket(w, [...days, z]), days, now))) : null].filter(Boolean));
  box.scrollTop = keepTop;
}
