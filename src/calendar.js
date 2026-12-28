const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k != null)); return e; };
const { MIN, IDLE, dayStart, addDays, dur, clock, rangeStart, shift } = Store;
const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const DAY = 864e5;

let st = null, tab = 'cal', view = 'week', at = Date.now(), lit = null, sel = null, busy = false, showGone = false, sorted = false, HOUR = 48;
try { view = localStorage.view || 'week'; tab = localStorage.tab || 'cal'; HOUR = +localStorage.hour || 48; } catch {}
const keep = () => { try { Object.assign(localStorage, { view, tab, hour: HOUR }); } catch {} };

const act = (id) => st.activities.find((a) => a.id === id) || { id, name: '', color: 0 };
const nameOf = (id) => act(id).name;
const K = (id) => 'k' + (act(id).color || 0);
const sw = (id) => el('span', 'sw ' + K(id));
const from = () => rangeStart(view, at), to = () => shift(view, from(), 1);
const sumOf = (o) => Object.entries(o).reduce((a, [k, v]) => a + (k === IDLE ? 0 : v), 0);
const minuteOf = (t, day) => { if (t <= day) return 0; if (t >= addDays(day, 1)) return 1440; const d = new Date(t); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
const timeAt = (day, min) => { const d = new Date(day); d.setMinutes(Math.round(min)); return +d; };
const md = (t) => `${new Date(t).getMonth() + 1}月${new Date(t).getDate()}日`;

// ———————————————— 提示框 ————————————————
function tip(x, y, kids) {
  const t = $('tip');
  if (!kids) { t.hidden = true; return; }
  t.replaceChildren(...kids); t.hidden = false;
  const r = t.getBoundingClientRect();
  t.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, x + 14)) + 'px';
  t.style.top = (y + 18 + r.height > innerHeight ? y - r.height - 10 : y + 16) + 'px';
}
const tipLine = (id, ms, name) => el('div', '', sw(id), el('span', '', name || nameOf(id)), el('span', 'num', dur(ms)));

// ———————————————— 日历：日 / 周 ————————————————
function drawGrid(src) {
  const data = src || st, now = Date.now(), a = from(), n = view === 'week' ? 7 : 1, z = addDays(a, n), today = dayStart(now);
  const days = [], cols = [];
  const list = Store.all(data, now).filter((v) => v.e > a && v.s < z);
  if (data.gap) list.push({ ask: true, s: data.gap.s, e: data.gap.e });
  for (let i = 0; i < n; i++) {
    const day = addDays(a, i), end = addDays(day, 1), sum = sumOf(Store.totals(data, day, end, now));
    const h = el('div', 'day' + (day === today ? ' is' : ''), el('b', '', `${WD[new Date(day).getDay()]} ${new Date(day).getDate()}`), el('span', 'num', sum ? dur(sum) : ''));
    h.dataset.day = day; days.push(h);
    const c = el('div', 'col' + (day === today && n > 1 ? ' is' : '')); c.dataset.day = day;
    for (const v of list) if (v.e > day && v.s < end) c.append(block(v, day, end));
    if (day === today) { const l = el('div'); l.id = 'nowline'; l.style.top = (minuteOf(now, day) / 60) * HOUR + 'px'; c.append(l); }
    cols.push(c);
  }
  $('days').className = 'v-' + view;
  $('days').replaceChildren(...days);
  $('cols').replaceChildren(...cols);
  if (view === 'day') drawLog(data, a, z, now);
  if (sel) mark();
}
function block(v, day, end) {
  const y0 = (minuteOf(v.s, day) / 60) * HOUR, y1 = (minuteOf(v.e, day) / 60) * HOUR, h = Math.max(2, y1 - y0 - (v.live || y1 - y0 < 4 ? 0 : 1));
  const b = el('div', `b ${v.ask ? 'ask' : K(v.id)}${v.live ? ' live' : ''}${h < 8 ? ' tiny' : ''}${v.id && v.id === lit ? ' on' : ''}`);
  b.style.top = y0 + 'px'; b.style.height = h + 'px';
  Object.assign(b.dataset, { s: v.s, e: v.e, id: v.id || '', ...(v.ask ? { ask: 1 } : {}), ...(v.live ? { live: 1 } : {}) });
  if (h >= 18) {
    if (h < 22) b.classList.add('low'); if (h > 120) b.classList.add('tall');
    const nm = el('span', 'nm', v.ask ? '离开了，在做什么？' : nameOf(v.id)); nm.style.maxHeight = Math.max(1, Math.floor((h - 4) / 16)) * 16 + 'px';
    b.append(el('div', 'x', nm, h >= 38 ? el('span', 'r num', view === 'day' ? `${clock(v.s)} – ${v.live ? '现在' : clock(v.e)}` : dur(v.e - v.s)) : null));
  }
  if (h >= 14 && !v.ask) {
    if (v.s >= day) b.append(el('div', 'h top'));
    if (v.e <= end && !v.live) b.append(el('div', 'h end'));
  }
  return b;
}
function drawLog(data, a, z, now) {
  const l = Store.all(data, now).filter((v) => v.e > a && v.s < z).sort((x, y) => y.s - x.s);
  const head = el('div', 'sum', el('span', '', '这一天一共'), el('span', 'num', dur(sumOf(Store.totals(data, a, z, now)))));
  $('log').replaceChildren(...(l.length ? [head, ...l.map((v) => {
    const r = el('button', `log ${K(v.id)}${v.id === lit ? ' on' : ''}`, sw(v.id), el('span', 'n', nameOf(v.id)), el('span', 'r num', `${clock(v.s)} – ${v.live ? '现在' : clock(v.e)}`), el('span', 't num', dur(v.e - v.s)));
    Object.assign(r.dataset, { id: v.id, s: v.s, e: v.e, ...(v.live ? { live: 1 } : {}) });
    r.onclick = () => popBlock({ block: true, live: v.live, s: v.s, e: v.e, id: v.id }, r);
    return r;
  })] : [el('div', 'blank', '这一天没有记录。在左边的时间轴上拖出一段，可以补记。')]));
}
function mark() { document.querySelectorAll('.b').forEach((b) => b.classList.toggle('sel', !!sel && +b.dataset.s === sel.s && !!b.dataset.ask === !!sel.ask)); }

// ———————————————— 日历：月 ————————————————
function drawMonth() {
  const now = Date.now(), a = from(), z = to(), first = Store.weekStart(a), kids = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((w) => el('div', 'w', w));
  for (let d = first; d < z || new Date(d).getDay() !== 1; d = addDays(d, 1)) {
    const t = Object.entries(Store.totals(st, d, addDays(d, 1), now)).filter(([k, v]) => k !== IDLE && v >= 1000).sort((x, y) => y[1] - x[1]), sum = t.reduce((x, v) => x + v[1], 0);
    const bar = el('div', 'bar', ...t.map(([id, v]) => { const i = el('i', K(id)); i.style.flex = v / 1000; return i; }));
    const c = el('button', `cell${d < a || d >= z ? ' out' : ''}${d === dayStart(now) ? ' is' : ''}`, el('div', 'top', el('b', '', String(new Date(d).getDate())), el('span', 'num', sum ? dur(sum) : '')), sum ? bar : null, ...t.slice(0, 3).map(([id]) => el('p', '', sw(id), el('span', '', nameOf(id)))));
    c.onclick = () => { at = d; setView('day'); };
    c.onpointermove = (e) => sum && tip(e.clientX, e.clientY, [el('b', '', md(d)), ...t.map(([id, v]) => tipLine(id, v))]);
    c.onpointerleave = () => tip();
    kids.push(c);
  }
  $('month').replaceChildren(...kids);
}

// ———————————————— 左侧 ————————————————
function drawNow() {
  const now = Date.now(), c = st.current, d0 = dayStart(now), t = Store.totals(st, d0, addDays(d0, 1), now)[c.id] || 0;
  $('now').className = K(c.id);
  $('nname').textContent = nameOf(c.id);
  $('nsub').textContent = `${clock(c.s)} 开始${t - (now - Math.max(c.s, d0)) >= 1000 ? `，今天共 ${dur(t)}` : ''}`;
  $('nclock').textContent = dur(now - c.s);
  if (theme === 'code') dots($('ndots'), dur(now - c.s), $('now').clientWidth - 28, 8);
}
const DOTS = '<svg class="i" viewBox="0 0 16 16"><circle cx="3.5" cy="8" r="1.3"/><circle cx="8" cy="8" r="1.3"/><circle cx="12.5" cy="8" r="1.3"/></svg>';
const spanName = () => { const n = Date.now(), is = n >= from() && n < to(), d = new Date(from()); return is ? { day: '今天', week: '这一周', month: '这个月', year: '今年' }[view] : { day: md(d), week: `${md(d)} – ${md(addDays(to(), -1))}`, month: `${d.getFullYear()}年${d.getMonth() + 1}月`, year: `${d.getFullYear()}年` }[view]; };
function drawList() {
  if (sorted) return;
  const now = Date.now(), w = Store.totals(st, from(), to(), now);
  $('span').textContent = spanName() + '用时';
  const live = st.activities.filter((v) => !v.archived), box = $('acts');
  const key = live.map((v) => [v.id, v.name, v.color].join()).join('|');
  if (box.dataset.key !== key) { // 只有事项本身变了才重建，避免每秒打断悬停
    box.dataset.key = key;
    box.replaceChildren(...live.map((v) => {
      const m = el('button', 'm'); m.innerHTML = DOTS; m.title = '改名、换颜色、移除'; m.setAttribute('aria-label', `修改 ${v.name}`);
      const nameBox = el('b', '', v.name); nameBox.insertAdjacentHTML('beforeend', CIRCLE);
      const r = el('div', `act k${v.color}`, sw(v.id), el('span', 'n', nameBox), el('span', 't num'), m);
      r.dataset.id = v.id; r.tabIndex = 0; r.setAttribute('role', 'button');
      return r;
    }));
  }
  for (const r of box.children) {
    const id = r.dataset.id, t = r.querySelector('.t'), s = w[id] >= 1000 ? dur(w[id]) : '';
    r.classList.toggle('is', id === st.current.id); r.classList.toggle('on', id === lit);
    if (t.textContent !== s) t.textContent = s;
  }
  const gone = st.activities.filter((v) => v.archived);
  $('goneBox').hidden = !gone.length; $('old').textContent = `已移除的事（${gone.length}）`; $('gone').hidden = !showGone;
  if ($('gone').children.length !== gone.length) $('gone').replaceChildren(...gone.map((v) => { const b = el('button', '', el('span', '', v.name), el('span', '', '放回')); b.onclick = () => api.act('restore', v.id); return b; }));
}
function light(id) {
  if (id === lit) return;
  lit = id;
  document.querySelectorAll('.b, .act, .log').forEach((b) => b.classList.toggle('on', !!id && b.dataset.id === id));
}

function title() {
  const a = new Date(from()), b = new Date(addDays(to(), -1)), y = `${a.getFullYear()}年`;
  $('title').textContent = view === 'day' ? `${y}${md(a)}　${WD[a.getDay()]}` : view === 'week' ? `${y}${md(a)} – ${a.getMonth() === b.getMonth() ? b.getDate() + '日' : md(b)}` : view === 'month' ? `${y}${a.getMonth() + 1}月` : y;
}
function draw(tick) {
  if (!st) return;
  drawNow(); drawList(); title();
  $('cal').hidden = tab !== 'cal'; $('stats').hidden = tab !== 'stats';
  for (const [box, v] of [['tab', tab], ['mode', view]]) $(box).querySelectorAll('button').forEach((b) => { b.classList.toggle('sel', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); });
  $('mode').querySelector('[data-v=year]').hidden = tab === 'cal';
  if (tab === 'stats') { drawStats(tick); return; }
  if (busy) return;
  const mo = view === 'month';
  $('month').hidden = !mo; $('days').hidden = view !== 'week'; $('split').hidden = $('zoom').hidden = mo; $('log').hidden = view !== 'day';
  if (mo) drawMonth(); else { drawGrid(); $('days').style.paddingRight = $('scroll').offsetWidth - $('scroll').clientWidth + 'px'; }
}

// ———————————————— 加、改名、换颜色、排序 ————————————————
$('add').onclick = () => {
  const i = el('input'), w = el('div', 'adding', i); i.maxLength = 60; i.spellcheck = false; i.setAttribute('autocorrect', 'off'); i.placeholder = '写下名字，按回车';
  $('add').hidden = true; $('add').after(w); i.focus();
  let done = false;
  const close = () => { if (done) return; done = true; const v = i.value; w.remove(); $('add').hidden = false; if (v.trim()) api.act('add', v); };
  i.onkeydown = (e) => {
    e.stopPropagation(); if (e.isComposing) return;
    if (e.key === 'Enter') { if (!i.value.trim()) return close(); api.act('add', i.value); i.value = ''; } // 可以连着加
    if (e.key === 'Escape') { i.value = ''; close(); }
  };
  i.onblur = close;
};
$('old').onclick = () => { showGone = !showGone; drawList(); };

function popAct(id, anchor) {
  closePop();
  const a = act(id), i = el('input', 'name'); i.spellcheck = false; i.setAttribute('autocorrect', 'off'); i.value = a.name; i.maxLength = 60;
  const save = () => { if (i.value.trim() && i.value.trim() !== a.name) api.act('rename', id, i.value); };
  i.onkeydown = (e) => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { save(); i.onblur = null; closePop(); } if (e.key === 'Escape') { i.onblur = null; closePop(); } };
  i.onblur = save;
  const kids = [i];
  if (id !== IDLE) {
    const colors = el('div', 'colors', ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => { const b = el('button', `k${n}${n === a.color ? ' is' : ''}`); b.setAttribute('aria-label', `颜色 ${n}`); b.onclick = () => { api.act('recolor', id, n); colors.querySelectorAll('button').forEach((x) => x.classList.toggle('is', x === b)); }; return b; }));
    const rm = el('button', 'o plain', '从列表移除，记录保留'); rm.onclick = () => { i.onblur = null; closePop(); api.act('archive', id); };
    kids.push(colors, el('hr'), rm);
  }
  $('pop').replaceChildren(...kids); place(anchor); i.focus(); i.select();
}

$('acts').addEventListener('pointerdown', (e) => {
  const r = e.target.closest('.act');
  if (e.button || !r || e.target.closest('.m')) return;
  const id = r.dataset.id, y0 = e.clientY, all = [...$('acts').children], i0 = all.indexOf(r), box = all.map((x) => x.getBoundingClientRect()), last = all.length - 2;
  let on = false, to = i0;
  const move = (ev) => {
    const dy = ev.clientY - y0;
    if (!on) { if (Math.abs(dy) < 5 || id === IDLE) return; on = sorted = true; r.classList.add('held'); $('acts').classList.add('sorting'); r.setPointerCapture(ev.pointerId); }
    const mid = box[i0].top + box[i0].height / 2 + dy;
    to = 0; for (let k = 0; k <= last; k++) if (k !== i0 && mid > box[k].top + box[k].height / 2) to++;
    all.forEach((x, k) => { x.style.transform = k === i0 ? `translateY(${dy}px)` : k > i0 && k <= to ? `translateY(${-box[i0].height}px)` : k < i0 && k >= to ? `translateY(${box[i0].height}px)` : ''; });
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (!on) { api.act('switchTo', id); return; }
    const ids = all.map((x) => x.dataset.id); ids.splice(i0, 1); ids.splice(to, 0, id);
    sorted = false; $('acts').classList.remove('sorting'); $('acts').dataset.key = '';
    const m = new Map(st.activities.map((v) => [v.id, v]));
    st.activities = ids.map((v) => m.get(v)).concat(st.activities.filter((v) => !ids.includes(v.id)));
    drawList(); api.act('reorder', st.activities.map((v) => v.id));
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
$('acts').addEventListener('click', (e) => { const m = e.target.closest('.m'); if (m) popAct(m.closest('.act').dataset.id, m); });
$('acts').addEventListener('contextmenu', (e) => { const r = e.target.closest('.act'); if (r) { e.preventDefault(); popAct(r.dataset.id, r); } });
$('acts').addEventListener('keydown', (e) => { const r = e.target.closest('.act'); if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); api.act('switchTo', r.dataset.id); } });
addEventListener('pointerover', (e) => {
  if (busy || sorted || sel) return;
  const x = e.target.closest && e.target.closest('.b, .act, .log'); light(x ? x.dataset.id : null);
});
$('cols').addEventListener('pointermove', (e) => {
  const b = e.target.closest('.b');
  if (!b || busy || sel) return tip();
  tip(e.clientX, e.clientY, [el('b', '', b.dataset.ask ? '离开了，在做什么？' : nameOf(b.dataset.id)), el('div', 'num', `${clock(+b.dataset.s)} – ${b.dataset.live ? '现在' : clock(+b.dataset.e)}　${dur((b.dataset.live ? Date.now() : +b.dataset.e) - b.dataset.s)}`)]);
});
$('cols').addEventListener('pointerleave', () => tip());

// ———————————————— 在日历上修改 ————————————————
const readTime = (v, near) => { // 接受 9:05、09:05:30、0905、090530
  const m = v.trim().replace(/[：.\s]/g, ':').match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/) || v.trim().match(/^(\d{2})(\d{2})(\d{2})?$/);
  if (!m || +m[1] > 23 || +m[2] > 59 || +(m[3] || 0) > 59) return null;
  const d = new Date(near); d.setHours(+m[1], +m[2], +(m[3] || 0), 0); return +d;
};
function popBlock(o, anchor) {
  sel = o; busy = true; mark(); light(null); tip();
  const p = $('pop'), A = el('input', 'num'), B = el('input', 'num'), len = el('span', 'len num');
  const show = () => { A.value = clock(o.s); B.value = o.live ? '现在' : clock(o.e); len.textContent = dur((o.live ? Date.now() : o.e) - o.s); A.classList.remove('bad'); B.classList.remove('bad'); };
  B.disabled = !!o.live; A.disabled = !!o.ask; if (o.ask) B.disabled = true;
  A.setAttribute('aria-label', '开始时间'); B.setAttribute('aria-label', '结束时间');
  const apply = async (inp) => {
    const s = readTime(A.value, o.s), e = o.live ? Date.now() : readTime(B.value, o.e);
    if (s === Math.floor(o.s / 1000) * 1000 && (o.live || e === Math.floor(o.e / 1000) * 1000)) return show();
    const s2 = s != null && Math.floor(o.s / 1000) * 1000 === s ? o.s : s, e2 = e != null && Math.floor(o.e / 1000) * 1000 === e ? o.e : e;
    if (s2 == null || e2 == null || e2 - s2 < 1000 || e2 > Date.now()) { inp.classList.add('bad'); return; }
    if (o.block) { if (!(await api.act('retime', o.s, s2, e2))) { inp.classList.add('bad'); return; } }
    o.s = s2; if (!o.live) o.e = e2; show();
    if (o.block && sel === o) { drawGrid(); mark(); }
  };
  for (const i of [A, B]) { i.onfocus = () => i.select(); i.onchange = () => apply(i); i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); if (e.key === 'Escape') { i.onchange = null; closePop(); } }; }
  show();
  const kids = [el('div', 'when', A, '–', B, len), ...st.activities.filter((v) => !v.archived || v.id === o.id).map((v) => {
    const b = el('button', `o k${v.color}${v.id === o.id ? ' is' : ''}`, sw(v.id), v.name);
    b.onclick = () => { closePop(); if (!o.block) api.act('paint', o.s, o.e, v.id); else if (v.id !== o.id) api.act('reassign', o.s, v.id); };
    return b;
  })];
  if (o.block) { const c = el('button', 'o plain', '清除这段记录'); c.onclick = () => { closePop(); api.act('paint', o.s, o.live ? Date.now() : o.e, null); }; kids.push(el('hr'), c); }
  p.replaceChildren(...kids); place(anchor);
}
function place(anchor) {
  const p = $('pop'); p.hidden = false; p.style.maxHeight = innerHeight - 16 + 'px';
  const r = anchor.getBoundingClientRect(), q = p.getBoundingClientRect();
  let x = r.right + 8; if (x + q.width > innerWidth - 8) x = r.left - q.width - 8; if (x < 8) x = Math.min(r.left + 40, innerWidth - q.width - 8);
  p.style.left = Math.max(8, x) + 'px'; p.style.top = Math.max(8, Math.min(innerHeight - q.height - 8, Math.max(r.top, 60))) + 'px';
}
function closePop() { if ($('pop').hidden) return; const f = document.activeElement; if (f && $('pop').contains(f)) f.blur(); $('pop').hidden = true; sel = null; busy = false; draw(); }

const snapTo = (day, y, now) => {
  const m = (y / HOUR) * 60, grid = HOUR >= 180 ? 1 : 5, near = [];
  for (const v of Store.all(st, now)) for (const t of [v.s, v.e]) if (t > day && t < addDays(day, 1)) near.push(t);
  const hit = near.find((t) => Math.abs(minuteOf(t, day) - m) * HOUR / 60 < 5); // 靠近已有的边就对齐过去，精确到秒，不留缝
  return hit ?? timeAt(day, Math.max(0, Math.min(1440, Math.round(m / grid) * grid)));
};
$('cols').addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const h = e.target.closest('.h'), b = e.target.closest('.b'), col = e.target.closest('.col');
  if (!$('pop').hidden) { closePop(); return; }
  if (!col) return;
  const day = +col.dataset.day, now = Date.now(), y = (ev) => ev.clientY - $('cols').getBoundingClientRect().top;
  let move = null, up;
  if (b && h) { // 拖边缘
    const s = +b.dataset.s, end = +b.dataset.e, isTop = h.classList.contains('top'), y0 = e.clientY; let r = null, on = false;
    const copy = JSON.stringify({ ...st, sessions: st.sessions.filter((v) => v.e > from() - DAY && v.s < to() + DAY) });
    move = (ev) => {
      if (!on && Math.abs(ev.clientY - y0) < 3) return;
      on = busy = true; document.body.classList.add('sizing');
      const t = Math.min(now, snapTo(day, y(ev), now));
      r = isTop ? [Math.min(t, end - 1000), end] : [s, Math.max(t, s + 1000)];
      const c = new Store(JSON.parse(copy), now); c.retime(s, r[0], r[1], now); drawGrid(c.d);
      tip(ev.clientX, ev.clientY, [el('div', 'num', `${clock(r[0])} – ${b.dataset.live ? '现在' : clock(r[1])}　${dur(r[1] - r[0])}`)]);
    };
    up = () => { busy = false; tip(); document.body.classList.remove('sizing'); if (on && r) api.act('retime', s, ...r); else draw(); };
  } else if (b) {
    const d = b.dataset;
    up = () => popBlock(d.ask ? { ask: true, s: +d.s, e: +d.e } : { block: true, live: !!d.live, s: +d.s, e: +d.e, id: d.id }, b);
  } else { // 在空白处拖出一段
    const t0 = snapTo(day, y(e), now); let o = null, g = null;
    move = (ev) => {
      const t1 = snapTo(day, y(ev), now), s = Math.min(t0, t1), t = Math.min(now, Math.max(t0, t1));
      if (t - s < MIN) { if (g) g.remove(); g = o = null; return; }
      busy = true; if (!g) { g = el('div', 'b k0 sel', el('div', 'x num')); col.append(g); }
      o = { s, e: t };
      const a = (minuteOf(s, day) / 60) * HOUR; g.style.top = a + 'px'; g.style.height = (minuteOf(t, day) / 60) * HOUR - a + 'px';
      g.firstChild.textContent = dur(t - s); g.dataset.s = s;
      tip(ev.clientX, ev.clientY, [el('div', 'num', `${clock(s)} – ${clock(t)}　${dur(t - s)}`)]);
    };
    up = () => { tip(); if (o) popBlock(o, g); else busy = false; };
  }
  const done = () => { if (move) removeEventListener('pointermove', move); removeEventListener('pointerup', done); up(); };
  if (move) addEventListener('pointermove', move);
  addEventListener('pointerup', done);
});
addEventListener('pointerdown', (e) => { if (!$('pop').hidden && !e.target.closest('#pop') && !e.target.closest('#cols')) closePop(); }, true);
addEventListener('resize', () => { pixelSize(); closePop(); draw(); });

// ———————————————— 翻页、缩放 ————————————————
function go(n) { closePop(); at = n === 0 ? Date.now() : shift(view, from(), n); draw(); if (n === 0) toNow(); }
function setView(v) { const was = view; closePop(); view = v; tip(); keep(); draw(); if (was === 'month') toNow(); }
function setTab(v) { closePop(); tab = v; if (v === 'cal' && view === 'year') view = 'month'; tip(); keep(); draw(); }
function toNow() { $('scroll').scrollTop = Math.max(0, (minuteOf(Date.now(), dayStart(Date.now())) / 60) * HOUR - $('scroll').clientHeight * 0.6); }
function zoom(k, y) {
  const box = $('scroll'), r = box.getBoundingClientRect(), off = y == null ? box.clientHeight / 2 : y - r.top, was = HOUR, pos = (box.scrollTop + off - 10) / was;
  HOUR = Math.max(28, Math.min(1200, HOUR * k)); if (Math.abs(HOUR - was) < 0.01) return;
  hours(); draw(); box.scrollTop = pos * HOUR + 10 - off; keep();
}
function hours() {
  $('grid').style.setProperty('--hour', HOUR + 'px');
  const st = HOUR >= 600 ? 5 : HOUR >= 240 ? 15 : HOUR >= 110 ? 30 : 60, kids = [];
  for (let m = st; m < 1440; m += st) { const s = el('span', 'num', `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`); s.style.top = (m / 60) * HOUR + 'px'; kids.push(s); }
  $('hours').replaceChildren(...kids);
}
$('prev').onclick = () => go(-1); $('next').onclick = () => go(1); $('today').onclick = () => go(0);
$('mode').onclick = (e) => e.target.dataset.v && setView(e.target.dataset.v);
$('tab').onclick = (e) => e.target.dataset.v && setTab(e.target.dataset.v);
$('zoom').onclick = (e) => { const b = e.target.closest('button'); if (b) zoom(b.dataset.z > 0 ? 1.6 : 1 / 1.6); };
$('scroll').addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); if (!busy) zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 180), e.clientY); } }, { passive: false });
for (const id of ['scroll', 'stats']) $(id).addEventListener('scroll', () => tip(), { passive: true });
$('days').onclick = (e) => { const d = e.target.closest('.day'); if (d && view === 'week') { at = +d.dataset.day; setView('day'); } };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); closePop(); api.act('undo'); }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') closePop();
  if (e.key === 'ArrowLeft') go(-1);
  if (e.key === 'ArrowRight') go(1);
});

let theme = '';
for (const t of THEME_IDS) { const b = el('button', '', THEMES[t].name); b.dataset.t = t; b.onclick = () => api.act('theme', t); $('themes').append(b); }
function setTheme(t) {
  if (t === theme) return;
  theme = t; document.documentElement.dataset.theme = t;
  $('themes').querySelectorAll('button').forEach((b) => { b.classList.toggle('sel', b.dataset.t === t); b.setAttribute('aria-pressed', b.dataset.t === t); });
  pixelSize();
}
// 点阵字只有放大到整数倍才清楚，按屏幕缩放挑合适的字号
function pixelSize() {
  const d = devicePixelRatio, fit = (min) => { let k = 1; while ((12 * k) / d < min - 0.01) k++; return (12 * k) / d; }, s = fit(12), m = fit(16), r = document.documentElement.style;
  if (theme === 'pixel') { r.setProperty('--s', s + 'px'); r.setProperty('--m', (m > 20 ? s : m) + 'px'); } else { r.removeProperty('--s'); r.removeProperty('--m'); }
}
document.fonts.addEventListener('loadingdone', () => draw());
let first = true;
api.on('state', (v) => { if (first) setTimeout(() => invoke('show_main'), 30); st = v; setTheme(v.theme); if (first) { first = false; if (tab === 'cal' && view === 'year') view = 'week'; hours(); draw(); toNow(); } else draw(); });
api.on('view', (v) => { if (v === 'add') $('add').click(); else setTab(v); });
// 每秒走一次：正在做的那块、列表里的时间、日历上正在长的那一段
setInterval(() => {
  if (!st || document.hidden) return;
  drawNow(); drawList();
  if (tab === 'stats') return drawStats(true);
  if (busy || view === 'month' || Date.now() < from() || Date.now() >= to()) return;
  const now = Date.now(), day = dayStart(now), y = (minuteOf(now, day) / 60) * HOUR, l = $('nowline');
  if (!l || +l.parentNode.dataset.day !== day) return draw();
  l.style.top = y + 'px';
  const b = l.parentNode.querySelector('.b.live');
  if (b) { const top = parseFloat(b.style.top); if (y - top >= 18 !== !!b.querySelector('.x')) return draw(); b.style.height = Math.max(2, y - top) + 'px'; const r = b.querySelector('.r'); if (r && view === 'week') r.textContent = dur(now - b.dataset.s); }
  if (view === 'day') { const s = document.querySelector('#log .sum .num'); if (s) s.textContent = dur(sumOf(Store.totals(st, day, addDays(day, 1), now))); }
  const lg = document.querySelector('.log[data-live] .t'); if (lg) lg.textContent = dur(now - st.current.s);
  const h = [...$('days').children].find((x) => +x.dataset.day === day); if (h) h.lastChild.textContent = dur(sumOf(Store.totals(st, day, addDays(day, 1), now)));
}, 1000);

// 都准备好了，向 host.js 要数据；画好第一屏再让窗口露面
setTimeout(() => emit('main-ready'), 0);
