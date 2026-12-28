// 统计页。所有数字都从同一份裁好的记录算出，精确到秒。空闲单独列，不算进总数。
let only = null;
const HR = 3600e3;

const hoursText = (h) => (h < 1 ? Math.round(h * 60) + ' 分' : (h % 1 ? h.toFixed(1) : h) + ' 时');
function niceTop(ms) { // 纵轴取整
  const h = Math.max(ms / HR, 1 / 60);
  for (const s of [1 / 60, 5 / 60, 10 / 60, 15 / 60, 0.5, 1, 2, 3, 4, 5, 10, 20, 25, 50, 100, 200, 500]) if (h / s <= 4) return { step: s, top: Math.ceil(h / s - 1e-9) * s };
  return { step: 1000, top: Math.ceil(h / 1000) * 1000 };
}

// 堆叠柱：每格 { 事: 毫秒 }，顺序跟左侧列表一致，颜色跟着事走
function bars(cells, labels, { height = 190, avg = 0, tips, today = -1, click } = {}) {
  const order = st.activities.map((a) => a.id).filter((i) => i !== IDLE), max = Math.max(...cells.map(sumOf), 0), { step, top } = niceTop(max);
  const plot = el('div', 'plot'); plot.style.height = height + 'px';
  for (let v = 0; v <= top + 1e-9; v += step) { const l = el('div', 'line' + (v ? '' : ' zero'), el('span', '', v ? hoursText(+v.toFixed(3)) : '0')); l.style.bottom = (v / top) * 100 + '%'; plot.append(l); }
  cells.forEach((c, i) => {
    const s = el('div', 'stack');
    for (const id of order) if ((c[id] / HR / top) * height >= 1.5) { const b = el('i', K(id)); b.style.height = (c[id] / HR / top) * 100 + '%'; s.append(b); }
    const col = el('div', 'colm', s), sum = sumOf(c);
    col.onpointermove = (e) => tip(e.clientX, e.clientY, [el('b', '', tips(i)), ...(sum ? order.filter((id) => c[id] >= 1000).sort((x, y) => c[y] - c[x]).map((id) => tipLine(id, c[id])) : [el('div', '', '没有记录')]), ...(sum && Object.keys(c).filter((k) => k !== IDLE).length > 1 ? [el('div', '', el('span', '', '一共'), el('span', 'num', dur(sum)))] : [])]);
    col.onpointerleave = () => tip();
    if (click) col.onclick = () => { tip(); click(i); };
    plot.append(col);
  });
  if (avg > 0 && avg / HR < top) { const a = el('div', 'line avg'); a.style.bottom = (avg / HR / top) * 100 + '%'; plot.append(a); }
  return el('div', '', plot, el('div', 'xs', ...labels.map((t, i) => el('span', i === today ? 'is' : '', t))));
}
const legend = (ids, avg) => (ids.length > 1 || avg ? el('div', 'key', ...(ids.length > 1 ? ids.map((id) => el('span', 'o', sw(id), nameOf(id))) : []), avg ? el('span', 'o', el('i', 'dash'), `平均 ${dur(avg)}`) : null) : null);

function ring(tasks, total) {
  const N = 'http://www.w3.org/2000/svg', svg = document.createElementNS(N, 'svg'), R = 100, r = 72;
  svg.setAttribute('viewBox', '-104 -104 208 208');
  const parts = tasks.slice(0, 5).map((t) => ({ ids: [t.id], ms: t.ms, k: K(t.id), name: nameOf(t.id) })), rest = tasks.slice(5);
  if (rest.length) parts.push({ ids: rest.map((t) => t.id), ms: rest.reduce((a, t) => a + t.ms, 0), k: 'k0', name: rest.length === 1 ? nameOf(rest[0].id) : `其余 ${rest.length} 件` });
  if (rest.length === 1) parts[5].k = K(rest[0].id);
  const num = el('span', 'num', dur(total)), cap = el('span', '', '合计'), box = el('div', 'ring', el('div', 'mid', num, cap));
  let a = 0;
  const gap = parts.length > 1 ? 1.1 / R : 0;
  for (const p of parts) {
    const w = (p.ms / total) * Math.PI * 2, s = a + gap, e = Math.max(s + 0.004, a + w - gap); a += w;
    const pt = (q, t) => `${(Math.sin(t) * q).toFixed(3)} ${(-Math.cos(t) * q).toFixed(3)}`;
    const path = document.createElementNS(N, 'path');
    path.setAttribute('class', p.k);
    if (parts.length === 1) { path.setAttribute('d', `M0 -${R}A${R} ${R} 0 1 1 -.01 -${R}ZM0 -${r}A${r} ${r} 0 1 0 -.01 -${r}Z`); path.setAttribute('fill-rule', 'evenodd'); }
    else { const s2 = s + gap * (R / r - 1), e2 = Math.max(s2 + 0.002, e - gap * (R / r - 1)), big = e - s > Math.PI ? 1 : 0; path.setAttribute('d', `M${pt(R, s)}A${R} ${R} 0 ${big} 1 ${pt(R, e)}L${pt(r, e2)}A${r} ${r} 0 ${big} 0 ${pt(r, s2)}Z`); }
    path.dataset.ids = p.ids.join(' ');
    path.onpointerenter = () => focus(p.ids[0], p);
    path.onpointerleave = () => focus(null);
    if (p.ids.length === 1) path.onclick = () => { only = p.ids[0]; drawStats(); };
    svg.append(path);
  }
  function focus(id, p) {
    p = p || (id && parts.find((x) => x.ids.includes(id)));
    svg.querySelectorAll('path').forEach((x, i) => { x.style.opacity = p && parts[i] !== p ? 0.3 : 1; });
    const one = id && p && p.ids.length > 1 && box.dataset.row === id ? tasks.find((t) => t.id === id) : null;
    num.textContent = p ? (((one ? one.ms : p.ms) / total) * 100).toFixed(1) + '%' : dur(total);
    cap.textContent = p ? (one ? nameOf(id) : p.name) : '合计';
    $('stats').querySelectorAll('.rank tbody tr').forEach((x) => x.classList.toggle('on', !!p && p.ids.includes(x.dataset.id)));
  }
  box.prepend(svg); box.focusTask = focus;
  return box;
}
function rank(tasks, total, link) {
  const top = tasks[0].ms, tb = el('tbody');
  const pc = (v) => (v < 0.05 ? '<0.1%' : v >= 99.95 ? '100%' : v.toFixed(1) + '%');
  for (const t of tasks) {
    const b = el('div', 'bar'); b.style.width = `calc(${(t.ms / top) * 100}% - var(--off, 19px))`;
    const r = el('tr', K(t.id), el('td', '', el('div', 'nm', sw(t.id), el('span', '', nameOf(t.id))), b), el('td', 'num', dur(t.ms)), el('td', 'num dim', pc((t.ms / total) * 100)), el('td', 'num dim', String(t.n)), el('td', 'num dim opt', dur(t.ms / t.n)), el('td', 'num dim', dur(t.max)));
    r.dataset.id = t.id; r.tabIndex = 0; r.title = '点一下只看这件事';
    r.onpointerenter = () => { link.dataset.row = t.id; link.focusTask(t.id); r.parentNode.querySelectorAll('tr').forEach((x) => x.classList.toggle('on', x === r)); };
    r.onpointerleave = () => { delete link.dataset.row; link.focusTask(null); };
    r.onclick = () => { only = t.id; drawStats(); $('stats').scrollTop = 0; };
    r.onkeydown = (e) => { if (e.key === 'Enter') r.onclick(); };
    tb.append(r);
  }
  return el('table', 'rank', el('thead', '', el('tr', '', ...['', '时间', '占比', '次数', '平均每次', '最长一次'].map((h, i) => el('th', i === 4 ? 'opt' : '', h)))), tb);
}
// 每个标题在代码风格里前面带一条命令
const CMD = { 每个钟点做了多久: 'hist --hour', 每个月的时间: 'log --by-month', 每天的时间: 'log --by-day', 时间花在哪些事上: 'diff --stat', 每天是怎么过的: 'punchcard', 一年里的每一天: 'graph --year', '一次能做多久（次数）': 'hist --length', 通常在几点做事: 'hist --hour', 从几点到几点: 'blame' };
const h2 = (t) => { const h = el('h2', '', t); h.dataset.cmd = CMD[t] || ''; return h; };
// 稿纸：一行一小时，一格十分钟，涂到几分几秒就是几分几秒
function tenGrid(list, days, now) {
  const box = el('div', 'ten v-' + view), first = Math.min(8, ...list.map((v) => new Date(v.s).getHours())), rows = [];
  for (let h = first; h < 24; h++) rows.push(h);
  const hrs = el('div', 'hrs num', el('span')); rows.forEach((h) => hrs.append(el('span', '', String(h)))); box.append(hrs);
  for (const d of days) {
    const g = el('div', 'gr'), n = new Date(d);
    for (const v of list) {
      const s = Math.max(v.s, d), e = Math.min(v.e, addDays(d, 1)); if (e <= s) continue;
      for (let m = minuteOf(s, d), z = minuteOf(e, d); m < z - 1e-6;) {
        const h = Math.floor(m / 60 + 1e-9), t = Math.min(z, (h + 1) * 60), i = el('i', K(v.id));
        i.style.left = ((m - h * 60) / 60) * 100 + '%'; i.style.width = ((t - m) / 60) * 100 + '%'; i.style.top = ((h - first) / rows.length) * 100 + '%'; i.style.height = 100 / rows.length + '%';
        i.onpointermove = (ev) => tip(ev.clientX, ev.clientY, [el('b', '', nameOf(v.id)), el('div', 'num', `${clock(s)} – ${v.live ? '现在' : clock(e)}　${dur(e - s)}`)]);
        i.onpointerleave = () => tip(); g.append(i); m = t;
      }
    }
    g.style.setProperty('--rows', rows.length);
    box.append(el('div', 'dy' + (d === dayStart(now) ? ' is' : ''), el('span', 'd', `${WD[n.getDay()]} ${n.getDate()}`), g));
  }
  return box;
}
function ribbons(list, days, now) {
  if (theme === 'paper' && view === 'week') return tenGrid(list, days, now);
  const box = el('div', 'ribbons ' + view), pct = (t, d) => (minuteOf(t, d) / 1440) * 100;
  const scale = () => { const s = el('div', 'scale num'); for (const h of [0, 3, 6, 9, 12, 15, 18, 21, 24]) { const x = el('span', '', h + ':00'); x.style.left = (h / 24) * 100 + '%'; s.append(x); } return [el('span'), s, el('span')]; };
  box.append(...scale());
  for (const d of days) {
    const end = addDays(d, 1), rib = el('div', 'rib'); let sum = 0;
    for (const v of list) {
      if (v.e <= d || v.s >= end) continue;
      const s = Math.max(v.s, d), e = Math.min(v.e, end), i = el('i', K(v.id));
      i.style.left = pct(s, d) + '%'; i.style.width = pct(e, d) - pct(s, d) + '%';
      if (v.id !== IDLE) sum += e - s;
      i.onpointermove = (ev) => tip(ev.clientX, ev.clientY, [el('b', '', nameOf(v.id)), el('div', 'num', `${clock(s)} – ${v.live ? '现在' : clock(e)}　${dur(e - s)}`)]);
      i.onpointerleave = () => tip();
      rib.append(i);
    }
    const n = new Date(d);
    box.append(el('span', 'd' + (d === dayStart(now) ? ' is' : ''), view === 'week' ? `${WD[n.getDay()]} ${n.getDate()}` : `${n.getDate()}日 ${WD[n.getDay()][1]}`), rib, el('span', 't num', sum >= 1000 ? dur(sum) : ''));
  }
  return box;
}
function yearMap(cells, days, now) {
  const k = only ? K(only) : 'k1', max = Math.max(...cells.map(sumOf)), box = el('div', 'year ' + k), lv = (v) => (v <= 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  let col = 0, m = -1;
  days.forEach((d, i) => {
    const w = (new Date(d).getDay() + 6) % 7; if (i === 0 || w === 0) col++;
    if (new Date(d).getMonth() !== m && (w === 0 || i === 0)) { m = new Date(d).getMonth(); const t = el('span', 'm', m + 1 + '月'); t.style.gridColumn = col; box.append(t); }
    const v = sumOf(cells[i]), c = el('div', 'c l' + lv(v)); c.style.gridColumn = col; c.style.gridRow = w + 2;
    if (d <= now) { c.dataset.v = v; c.onpointermove = (e) => tip(e.clientX, e.clientY, [el('b', '', `${md(d)} ${WD[new Date(d).getDay()]}`), el('div', 'num', v ? dur(v) : '没有记录')]); c.onpointerleave = () => tip(); c.onclick = () => { tip(); at = d; setView('day'); }; } else c.style.opacity = 0.4;
    box.append(c);
  });
  const sq = (n) => { const i = el('i'); i.className = 'c l' + n; return i; }, key = el('div', 'key lv year ' + k, '少', ...[0, 1, 2, 3, 4].map(sq), `多，最多一天 ${dur(max)}`);
  key.style.display = 'flex';
  return el('div', '', box, key);
}

// 每秒只改变了的数字、长度和弧线，不重建页面，悬停和滚动位置都不受影响
function patch(a, b, root) {
  if (!root && (a.tagName !== b.tagName || (a.children.length !== b.children.length))) { a.replaceWith(b); return; }
  if (root && a.children.length !== b.children.length) { a.replaceChildren(...b.children); return; }
  if (a.tagName === 'CANVAS') { const c = a.getContext('2d'); if (a.width !== b.width || a.height !== b.height) { a.width = b.width; a.height = b.height; a.style.cssText = b.style.cssText; } c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, a.width, a.height); if (b.width) c.drawImage(b, 0, 0); return; }
  if (a.classList.contains('mid') && a.parentNode.matches(':has(path:hover)')) return;
  if (a.classList.contains('mid') && document.querySelector('.rank tbody tr:hover')) return;
  if (!root && a.matches('.colm, .rib i, .gr i, .year .c')) { a.onpointermove = b.onpointermove; a.onclick = b.onclick; }
  if (!root && a.style && a.style.cssText !== b.style.cssText && a.tagName !== 'path') a.style.cssText = b.style.cssText;
  if (a.tagName === 'path') { if (a.getAttribute('d') !== b.getAttribute('d')) a.setAttribute('d', b.getAttribute('d')); return; }
  const kids = [...b.children], old = [...a.children];
  if (!kids.length) { if (a.textContent !== b.textContent) a.textContent = b.textContent; return; }
  old.forEach((x, i) => patch(x, kids[i]));
  for (let i = 0; i < a.childNodes.length; i++) { const x = a.childNodes[i], y = b.childNodes[i]; if (x.nodeType === 3 && y && y.nodeType === 3 && x.data !== y.data) x.data = y.data; }
}

function drawStats(tick) {
  const now = Date.now(), a = from(), z = to(), isNow = now >= a && now < z;
  if (tick && !isNow) return;
  if (only && !st.activities.some((x) => x.id === only)) only = null;
  const pick = (l) => (only ? l.filter((v) => v.id === only) : l), raw = Store.slices(st, a, z, now), list = pick(raw), work = only ? list : list.filter((v) => v.id !== IDLE);
  const count = (l) => l.reduce((x, v) => x + v.e - v.s, 0), total = count(work);
  const days = []; for (let d = a; d < z; d = addDays(d, 1)) days.push(d);
  const cellsAll = Store.bucket(only ? list.map((v) => ({ ...v })) : work, [...days, z]);
  const box = $('stats'), keepTop = box.scrollTop, kids = [];

  // 跟上一段的同一时刻比，进行中的一周不会拿半周去比整周
  const pa = shift(view, a, -1), pz = isNow ? Math.min(a, shift(view, now, -1)) : a, before = count(pick(Store.slices(st, pa, pz, now)).filter((v) => only || v.id !== IDLE));
  const prevName = { day: '前一天', week: '上一周', month: '上个月', year: '上一年' }[view], diff = total - before;
  const big = el('div', 'big num', dur(total));
  if (theme === 'code') { const c = el('canvas'); dots(c, dur(total), 420, 9.500); big.replaceChildren(c); big.setAttribute('aria-label', dur(total)); }
  const what = el('div', 'what', ...(only ? [sw(only), el('span', '', `${nameOf(only)}，${spanName()}`), (() => { const b = el('button', '', '看全部'); b.onclick = () => { only = null; drawStats(); }; return b; })()] : [spanName() + (isNow ? '一共' : ' 一共')]));
  const cmp = before > 0 ? `比${prevName}${isNow ? '同一时刻' : ''}${Math.abs(diff) < 1000 ? '持平' : (diff > 0 ? '多 ' : '少 ') + dur(Math.abs(diff))}` : '';
  const used = cellsAll.filter((c) => (only ? c[only] : sumOf(c)) > 0).length, best = work.reduce((x, v) => (!x || v.e - v.s > x.e - x.s ? v : x), null);
  const facts = [];
  const fact = (k, v, s) => facts.push(el('div', '', el('dt', '', k), el('dd', 'num', v, s ? el('small', '', s) : null)));
  if (view !== 'day' && used) fact('平均每天', dur(total / used), `有记录的 ${used} 天`);
  if (work.length) {
    fact('平均每次', dur(total / work.length), `一共 ${work.length} 次`);
    fact('最长一次', dur(best.e - best.s), (only ? '' : nameOf(best.id) + ' ') + (view === 'day' ? clock(best.s).slice(0, 5) : md(best.s)));
  }
  if (!only) fact('空闲', dur(count(raw.filter((v) => v.id === IDLE))));
  kids.push(el('div', 'lead', el('div', 'main', what, big, el('div', 'cmp', cmp)), el('dl', '', ...facts)));

  if (!work.length) kids.push(el('div', 'part blank', `${spanName()}还没有${only ? '这件事的' : ''}记录。`));
  else {
    const tasks = Store.byTask(work), ids = st.activities.map((x) => x.id).filter((i) => tasks.some((t) => t.id === i)), part = (t, ...k) => el('div', 'part', h2(t), ...k);
    // 只看"空闲"时也要能画出来
    const asWork = (cells) => cells;
    const dayIx = days.indexOf(dayStart(now));
    if (view === 'day') {
      const edges = Array.from({ length: 25 }, (_, h) => timeAt(a, h * 60));
      kids.push(part('每个钟点做了多久', bars(asWork(Store.bucket(work, edges)), Array.from({ length: 24 }, (_, h) => (h % 2 ? '' : String(h))), { tips: (i) => `${i}:00 – ${i + 1}:00`, today: isNow ? new Date(now).getHours() : -1 }), legend(ids)));
      if (theme === 'paper') kids.push(part('这一天是怎么过的', tenGrid(only ? list : raw, [a], now)));
    } else if (view === 'year') {
      const ms = Array.from({ length: 13 }, (_, i) => shift('month', a, i));
      kids.push(part('每个月的时间', bars(asWork(Store.bucket(work, ms)), Array.from({ length: 12 }, (_, i) => i + 1 + '月'), { tips: (i) => i + 1 + '月', today: isNow ? new Date(now).getMonth() : -1, click: (i) => { at = ms[i]; setView('month'); } }), legend(ids)));
    } else {
      kids.push(part('每天的时间', bars(asWork(cellsAll), days.map((d) => (view === 'week' ? `${WD[new Date(d).getDay()]} ${new Date(d).getDate()}` : new Date(d).getDate() % 2 || days.length < 16 ? String(new Date(d).getDate()) : '')), { avg: used > 1 ? total / used : 0, tips: (i) => `${md(days[i])} ${WD[new Date(days[i]).getDay()]}`, today: dayIx, click: (i) => { at = days[i]; setView('day'); } }), legend(ids, used > 1 ? total / used : 0)));
    }
    if (!only && total > 0) { const r = ring(tasks, total); kids.push(part('时间花在哪些事上', el('div', 'share', r, rank(tasks, total, r)))); }
    if (view === 'week' || view === 'month') kids.push(part('每天是怎么过的', ribbons(only ? list : raw, view === 'week' ? days : days.filter((d) => d <= now && d >= dayStart(raw[0] ? Math.min(...raw.map((v) => v.s)) : a)), now)));
    if (view === 'year') kids.push(part('一年里的每一天', yearMap(cellsAll, days, now)));

    const len = Store.byLength(work), most = Math.max(...len.map((x) => x.n)), lens = el('div', 'plot'); lens.style.height = '150px';
    const st2 = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find((v) => most / v <= 4) || 10000, top = Math.ceil(most / st2) * st2;
    for (let v = 0; v <= top; v += st2) { const l = el('div', 'line' + (v ? '' : ' zero'), el('span', 'num', String(v))); l.style.bottom = (v / top) * 100 + '%'; lens.append(l); }
    for (const x of len) { const i = el('i', only ? K(only) : ''), s = el('div', 'stack' + (only ? '' : ' ink')); i.style.height = (x.n / top) * 100 + '%'; if (x.n) s.append(i); const c = el('div', 'colm', s); c.onpointermove = (e) => tip(e.clientX, e.clientY, [el('b', '', x.name), el('div', '', `${x.n} 次`)]); c.onpointerleave = () => tip(); lens.append(c); }
    const lenPart = el('div', '', h2('一次能做多久（次数）'), lens, el('div', 'xs', ...len.map((x) => el('span', '', x.name))));
    if (view === 'day') kids.push(el('div', 'part', el('div', 'two', lenPart, turns(work))));
    else kids.push(el('div', 'part', el('div', 'two', el('div', '', h2('通常在几点做事'), bars(Store.byHour(work), Array.from({ length: 24 }, (_, h) => (h % 3 ? '' : String(h))), { height: 150, tips: (i) => `${i}:00 – ${i + 1}:00，${spanName()}累计` })), lenPart)));
  }
  if (tick) { const fresh = el('div', '', ...kids); patch(box, fresh, true); return; }
  tip(); box.replaceChildren(...kids); box.scrollTop = keepTop;
}
// 当天：每件事第一次和最后一次是几点
function turns(work) {
  const seen = {}; for (const v of work) { const x = (seen[v.id] ||= { id: v.id, s: v.s, e: v.e, live: v.live }); x.s = Math.min(x.s, v.s); if (v.e >= x.e) { x.e = v.e; x.live = v.live; } }
  const rows = Object.values(seen).sort((x, y) => x.s - y.s);
  return el('div', '', h2('从几点到几点'), el('table', 'rank', el('tbody', '', ...rows.map((v) => el('tr', K(v.id), el('td', '', el('div', 'nm', sw(v.id), el('span', '', nameOf(v.id)))), el('td', 'num', clock(v.s)), el('td', 'num', v.live ? '现在' : clock(v.e)))))));
}
