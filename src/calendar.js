const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k != null)); return e; };
const { MIN, IDLE, dayStart, addDays, dur, long, brief, hm, clock, rangeStart, shift } = Store;
setLang(sessionStorage.lang || window.LANG); // 窗口开着时换了语言，会记在 sessionStorage 里重开一次页面
const WD = L(['周日', '周一', '周二', '周三', '周四', '周五', '周六'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
const MON = L(Array.from({ length: 12 }, (_, i) => i + 1 + '月'), ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
const GAP = L('　', ' · '); // 起止和时长之间
const DAY = 864e5;

let st = null, only = null, view = 'week', span = 'month', at = Date.now(), lit = null, sel = null, busy = false, showGone = false, sorted = false;
// 日、周默认把一整天正好放进一页，窗口多大都不用滑；没有记录的凌晨收成一条（fold），地方留给白天。zoomed 是放大了几倍，只是临时看细处，换视图或重开就回到全天
let zoomed = 1, HOUR = 28; // HOUR：一小时多高
const PAD = 8, FOLD = 20; // 上下留的边；收起的凌晨有多高
const LINE = () => (view === 'week' ? { pixel: 14, paper: 12 }[theme] || 11 : 14); // 一段至少多高才写得下一行字；日视图写不下的会引到旁边
let fold = null, unfold = false; // fold：收起的是几分到几分；unfold：点开过，就一直展开
const Y = (m) => (!fold || m <= fold[0] ? (m / 60) * HOUR : m < fold[1] ? (fold[0] / 60) * HOUR + ((m - fold[0]) / (fold[1] - fold[0])) * FOLD : ((m - fold[1] + fold[0]) / 60) * HOUR + FOLD);
const minAt = (y) => { if (!fold) return (y / HOUR) * 60; const a = Y(fold[0]); return y <= a ? (y / HOUR) * 60 : y < a + FOLD ? fold[0] + ((y - a) / FOLD) * (fold[1] - fold[0]) : ((y - FOLD) / HOUR) * 60 + fold[1] - fold[0]; };
try { view = localStorage.view || 'week'; span = localStorage.span || 'month'; unfold = localStorage.unfold === '1'; if (!['day', 'week', 'month', 'stat'].includes(view)) view = 'stat'; } catch {}
const keep = () => { try { Object.assign(localStorage, { view, span, unfold: unfold ? '1' : '' }); } catch {} };

const act = (id) => st.activities.find((a) => a.id === id) || { id, name: '', color: 0 };
const nameOf = (id) => act(id).name;
const K = (id) => 'k' + (act(id).color || 0);
const sw = (id) => el('span', 'sw ' + K(id));
const range = () => (view === 'stat' ? span : view); // 统计里另选按周、按月还是按年
const from = () => rangeStart(range(), at), to = () => shift(range(), from(), 1);
const sumOf = (o) => Object.values(o).reduce((a, v) => a + v, 0);
// 某段时间里要算的记录：空闲不算；选了“只看这件事”就只剩它
const cut = (a, z, now, data = st) => Store.slices(data, a, z, now).filter((v) => v.id !== IDLE && (!only || v.id === only));
const on = (id) => st.live.some((v) => v.id === id);
const minuteOf = (t, day) => { if (t <= day) return 0; if (t >= addDays(day, 1)) return 1440; const d = new Date(t); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
const timeAt = (day, min) => { const d = new Date(day); d.setMinutes(Math.round(min)); return +d; };
const md = (t) => { const d = new Date(t); return MON[d.getMonth()] + L('', ' ') + d.getDate() + L('日', ''); };

// ———————————————— 提示框 ————————————————
function tip(x, y, kids) {
  const t = $('tip');
  if (!kids) { t.hidden = true; return; }
  t.replaceChildren(...kids); t.hidden = false;
  const r = t.getBoundingClientRect();
  t.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, x + 14)) + 'px';
  t.style.top = (y + 18 + r.height > innerHeight ? y - r.height - 10 : y + 16) + 'px';
}
const allLine = (l) => (Store.together(l) >= 1000 ? [el('div', '', el('span', '', L('实际一共', 'Actual total')), el('span', 'num', dur(Store.real(l))))] : []); // 有同时做的，各件加起来会比实际多，说明一下
const tipLine = (id, ms, name) => el('div', '', sw(id), el('span', '', name || nameOf(id)), el('span', 'num', dur(ms)));

// ———————————————— 日历：日 / 周 ————————————————
function drawGrid(src) {
  const data = src || st, now = Date.now(), a = from(), n = view === 'week' ? 7 : 1, z = addDays(a, n), today = dayStart(now);
  const days = [], cols = [];
  // 空白就是空闲，不画；不到一分钟的误点也不画，放大到看得清时才出现
  const list = Store.runs(Store.all(data, now).filter((v) => v.e > a - DAY && v.s < z && v.id !== IDLE)).filter((v) => v.e > a && (v.live || v.e - v.s >= MIN || ((v.e - v.s) / 36e5) * HOUR >= 1));
  if (data.gap) for (const [s, e] of Store.free(Store.all(data, now), data.gap.s, data.gap.e)) if (e - s >= MIN) list.push({ ask: true, s, e });
  // 安排：还没到的，和正在做的这件剩下的那截（run）
  for (const p of data.plans) if (p.e > a && p.s < z) list.push({ ...p, plan: true });
  for (const v of data.live) if (v.till > now && v.till > a && now < z) list.push({ id: v.id, s: now, e: v.till, plan: true, run: true });
  const each = Array.from({ length: n }, (_, i) => cut(addDays(a, i), addDays(a, i + 1), now, data)), most = Math.max(1, ...each.map(Store.real));
  for (let i = 0; i < n; i++) {
    const day = addDays(a, i), end = addDays(day, 1), sum = Store.real(each[i]);
    const h = el('div', 'day' + (day === today ? ' is' : ''), el('b', '', `${WD[new Date(day).getDay()]} ${new Date(day).getDate()}`), el('span', 'num', sum ? brief(sum) : ''), mini(each[i], sum / most));
    h.dataset.day = day; days.push(h);
    const c = el('div', 'col' + (day === today && n > 1 ? ' is' : '')); c.dataset.day = day;
    const row = Store.lanes(list.filter((x) => x.e > day && x.s < end)).sort((p, q) => p.at - q.at); // 靠右的叠在上面
    const small = view === 'day' ? row.filter((v) => !v.run && high(v, day) < LINE() && (v.ask || v.e - v.s >= MIN) && (!only || v.ask || v.id === only)) : [];
    const gut = small.length ? Math.round(Math.min(250, $('cols').clientWidth * 0.36)) : 0;
    for (const v of row) c.append(block(v, day, end, row, gut));
    if (gut) c.append(...sides(small, day, gut));
    if (view === 'week') c.append(...beside(row, day));
    if (day === today) { const l = el('div'); l.id = 'nowline'; l.style.top = Y(minuteOf(now, day)) + 'px'; c.append(l); }
    cols.push(c);
  }
  $('days').className = 'v-' + view;
  $('days').replaceChildren(...days);
  $('cols').replaceChildren(...cols);
  if (sel) mark();
}
// 一条横着的彩色条：长短是总时间，颜色是各件事的份额
function mini(list, k) {
  const o = Store.bucket(Store.weigh(list), [0, 1e15])[0], b = el('div', 'mini', ...st.activities.filter((v) => o[v.id]).map((v) => { const i = el('i', K(v.id)); i.style.flex = o[v.id] / 1000; return i; }));
  b.style.width = k * 100 + '%'; return b;
}
// 起止和时长。跨零点的写明是前一天，时长只算当天，跟这一天的总数对得上
const span2 = (s, e, live, day) => { const end = addDays(day, 1), out = s < day || e > end; return `${s < day ? L('前一天 ', 'day before ') : ''}${hm(s)} – ${live ? L('现在', 'now') : (e > end ? L('第二天 ', 'next day ') : '') + hm(e)}${GAP}${out ? L('当天 ', '') : ''}${long(Math.min(e, end) - Math.max(s, day))}${out ? L('', ' this day') : ''}`; };
const yOf = (t, day) => Y(minuteOf(t, day));
const high = (v, day) => { const h = yOf(v.e, day) - yOf(v.s, day); return Math.max(2, h - (v.live || h < 4 ? 0 : 1)); };
// 太短写不下字的几段：右边留一栏，引一条线把名字写在旁边，挤在一起就依次往下错开
function sides(list, day, gut) {
  const LH = 18, H = Y(1440), mid = (v) => yOf(v.s, day) + high(v, day) / 2;
  const l = [...list].sort((a, b) => !!b.ask - !!a.ask || b.e - b.s - (a.e - a.s)).slice(0, Math.floor(H / LH)).sort((a, b) => mid(a) - mid(b)), ys = [];
  l.forEach((v, i) => ys.push(Math.max(mid(v) - LH / 2, i ? ys[i - 1] + LH : 0)));
  for (let i = ys.length - 1, z = H; i >= 0; i--) z = ys[i] = Math.min(ys[i], z - LH);
  const lines = el('div', 'lines'); lines.style.width = gut + 'px';
  lines.innerHTML = `<svg width="24" height="${H}">${l.map((v, i) => `<path class="${v.ask ? 'k0' : K(v.id)}" d="M0 ${mid(v)}L20 ${ys[i] + LH / 2}"/>`).join('')}</svg>`;
  return [lines, ...l.map((v, i) => {
    const b = el('button', `side ${v.ask ? 'ask' : K(v.id)}${v.live ? ' live' : ''}${v.plan ? ' plan' : ''}`, el('span', 'num', hm(v.s)), el('span', 'nm', v.ask ? L('离开了，在做什么？', 'What were you doing?') : nameOf(v.id)), el('span', 'r num', long(v.e - v.s)));
    b.style.top = ys[i] + 'px'; b.style.width = gut - 26 + 'px'; mine(b, v); return b;
  })];
}
// 周视图格子窄，没有旁边那一栏：紧挨着的上面或下面有空白，就把名字写在那里。点名字底下还是点空白
function beside(row, day) {
  const T = theme === 'pixel' ? 13 : 12, box = row.map((v) => [yOf(v.s, day), yOf(v.s, day) + high(v, day)]), out = [];
  row.forEach((v, i) => {
    const [a, z] = box[i]; if (z - a >= LINE() || v.run || (only && v.id !== only && !v.ask) || (!v.live && v.e - v.s < MIN)) return;
    const free = (p, q) => p >= 0 && q <= Y(1440) && (!fold || q <= Y(fold[0]) || p >= Y(fold[1])) && !box.some(([s, e], k) => k !== i && s < q && e > p);
    const y = free(a - T, a) ? a - T : !v.live && free(z, z + T) ? z : null; if (y == null) return;
    box.push([y, y + T]); const t = el('span', `beside ${v.ask ? 'ask' : K(v.id)}`, v.ask ? L('在做什么？', 'What was this?') : nameOf(v.id)); t.style.top = y + 'px'; t.style.left = `calc(4px + (100% - 13px) * ${v.at / v.of})`; out.push(t);
  });
  return out;
}
const mine = (b, v) => Object.assign(b.dataset, { s: v.s, e: v.e, id: v.id || '', ...(v.ask ? { ask: 1 } : {}), ...(v.live ? { live: 1 } : {}), ...(v.plan ? { plan: 1 } : {}), ...(v.run ? { run: 1 } : {}) });
function block(v, day, end, row, gut) {
  const y0 = yOf(v.s, day), h = high(v, day), wide = view === 'day';
  const b = el('div', `b ${v.ask ? 'ask' : K(v.id)}${v.live ? ' live' : ''}${v.plan ? ' plan' : ''}${v.run ? ' run' : ''}${h < 8 ? ' tiny' : ''}${v.id && v.id === lit ? ' on' : ''}${only && v.id !== only && !v.ask ? ' dim' : ''}${v.at ? ' over' : ''}`);
  // 每段都一直铺到右边，后来同时做的叠在它右半边上：只在真的重叠时才变窄。最右边留一条空，挨着已有的一段也能再拖出一段同时做的
  const all = `(100% - ${13 + gut}px)`;
  b.style.left = `calc(2px + ${all} * ${v.at / v.of})`; b.style.width = `calc(${all} * ${1 - v.at / v.of} - 1px)`;
  b.style.top = y0 + 'px'; b.style.height = h + 'px';
  mine(b, v);
  // 名字只写在没被盖住的地方：上方有空位就横着写在上面，否则写在左边露出来的那一条里
  const near = row.filter((w) => w.at > v.at && w.s < v.e && w.e > v.s), room = Math.min(h, ...near.map((w) => yOf(w.s, day) - y0)), up = room >= LINE();
  if (!wide && (v.at || near.length)) b.classList.add('half');
  const H = up ? room : h;
  if (h >= LINE()) {
    if (h > 120 && (!up || room === h)) b.classList.add('tall');
    const nm = el('span', 'nm', v.ask ? L('离开了，在做什么？', 'What were you doing?') : nameOf(v.id)); nm.style.maxHeight = Math.max(1, Math.floor((H - 4) / 16)) * 16 + 'px';
    const next = up ? v.of : Math.min(v.of, ...near.map((w) => w.at));
    // 日视图够宽，名字和时间写在同一行；周视图格子窄，够高才在下一行写时长
    const x = el('div', 'x' + (wide ? ' row' : ''), nm, wide ? el('span', 'r num', v.run ? L(`到 ${hm(v.e)} 自动停下`, `Stops by itself at ${hm(v.e)}`) : span2(v.s, v.e, v.live, day)) : H >= 38 && v.of === 1 && $('cols').clientWidth >= 7 * 84 ? el('span', 'r num', brief(v.e - v.s)) : null);
    if (H < 22) { b.classList.add('low'); if (h < 22) b.classList.add('slim'); x.style.lineHeight = Math.min(18, H) + 'px'; if (H < 14) x.style.fontSize = Math.max(10, Math.floor(H) - 1) + 'px'; }
    if (next < v.of) x.style.width = `${((next - v.at) / (v.of - v.at)) * 100}%`;
    b.append(x);
  }
  if (!v.ask) { // 再短的一段也能拖：抓的地方往外伸最多 5 像素，里面占三分之一。
    // 外面只伸到空当的一半，不抢隔壁那段的边；细的写不下字，至少伸 2 像素才抓得住
    const y1 = y0 + h, least = h < 8 ? 2 : 0, rest = row.filter((w) => w !== v).map((w) => [yOf(w.s, day), yOf(w.s, day) + high(w, day)]);
    const grip = (c) => {
      const space = c === 'top' ? y0 - Math.max(-10, ...rest.filter(([a]) => a < y0).map(([, z]) => z)) : Math.min(1e9, ...rest.filter(([, z]) => z > y1).map(([a]) => a)) - y1;
      const g = el('div', 'h ' + c), out = Math.round(Math.max(least, Math.min(5, space / 2))); g.style.height = out + Math.min(6, h / 3) + 'px'; g.style.setProperty('--out', out + 'px'); return g;
    };
    if (v.s >= day && !v.run) b.append(grip('top'));
    if (v.e <= end && !v.live) b.append(grip('end'));
  }
  return b;
}
function mark() { document.querySelectorAll('.b').forEach((b) => b.classList.toggle('sel', !!sel && +b.dataset.s === sel.s && (sel.ask || b.dataset.id === sel.id) && !!b.dataset.ask === !!sel.ask)); }

// ———————————————— 日历：月 ————————————————
function drawMonth() {
  const now = Date.now(), a = from(), z = to(), first = Store.weekStart(a), kids = [...WD.slice(1), WD[0]].map((w) => el('div', 'w', w));
  const days = []; for (let d = first; d < z || new Date(d).getDay() !== 1; d = addDays(d, 1)) days.push([d, cut(d, addDays(d, 1), now)]);
  const most = Math.max(1, ...days.map(([, l]) => Store.real(l)));
  const fits = Math.max(0, Math.min(3, Math.floor((($('month').clientHeight - 30) / (days.length / 7) - 54) / 18))); // 一格放得下几件，整月一页看全
  for (const [d, l] of days) {
    const o = Store.bucket(l, [0, 1e15])[0], t = Object.entries(o).filter(([, v]) => v >= 1000).sort((x, y) => y[1] - x[1]), sum = Store.real(l), bar = mini(l, sum / most), todo = st.plans.filter((p) => p.s >= d && p.s < addDays(d, 1) && (!only || p.id === only));
    const c = el('button', `cell${d < a || d >= z ? ' out' : ''}${d === dayStart(now) ? ' is' : ''}`, el('div', 'top', el('b', '', String(new Date(d).getDate())), el('span', 'num', sum ? brief(sum) : '')), sum ? bar : null, ...t.slice(0, fits).map(([id]) => el('p', '', sw(id), el('span', '', nameOf(id)))), ...todo.slice(0, Math.max(0, fits - t.length)).map((p) => el('p', 'plan', sw(p.id), el('span', '', `${hm(p.s)} ${nameOf(p.id)}`))));
    c.onclick = () => { at = d; setView('day'); };
    c.onpointermove = (e) => (sum || todo.length) && tip(e.clientX, e.clientY, [el('b', '', md(d)), ...t.map(([id, v]) => tipLine(id, v)), ...allLine(l), ...todo.map((p) => el('div', '', sw(p.id), el('span', '', nameOf(p.id)), el('span', 'num', `${hm(p.s)} – ${hm(p.e)}`)))]);
    c.onpointerleave = () => tip();
    kids.push(c);
  }
  $('month').replaceChildren(...kids);
}

// ———————————————— 左侧 ————————————————
function drawNow() {
  const now = Date.now(), c = { id: st.live[0].id, s: Store.since(st, st.live[0]) }, n = st.live.length, d0 = dayStart(now), t = c.id === IDLE ? 0 : Store.totals(st, d0, addDays(d0, 1), now)[c.id] || 0;
  $('now').className = K(c.id);
  $('nname').textContent = Store.title(st);
  $('nsub').textContent = n > 1 ? L(`${hm(c.s)} 起，同时做 ${n} 件`, `Since ${hm(c.s)}, ${n} at once`) : L(`${hm(c.s)} 开始`, `Since ${hm(c.s)}`) + (t - (now - Math.max(c.s, d0)) >= MIN ? L(`，今天共 ${long(t)}`, `, ${long(t)} today`) : '');
  const till = n === 1 && st.live[0].till; if (till) $('nsub').textContent = L(`${hm(c.s)} 开始，到 ${hm(till)} 自动停下`, `Since ${hm(c.s)}, stops at ${hm(till)}`);
  $('nclock').textContent = dur(now - c.s);
  if (theme === 'code') dots($('ndots'), dur(now - c.s), $('now').clientWidth - 28, 8);
}
const DOTS = '<svg class="i" viewBox="0 0 16 16"><circle cx="3.5" cy="8" r="1.3"/><circle cx="8" cy="8" r="1.3"/><circle cx="12.5" cy="8" r="1.3"/></svg>';
const spanName = () => { const n = Date.now(), is = n >= from() && n < to(), d = new Date(from()); return is ? L({ day: '今天', week: '这一周', month: '这个月', year: '今年' }, { day: 'Today', week: 'This week', month: 'This month', year: 'This year' })[range()] : { day: md(d), week: `${md(d)} – ${md(addDays(to(), -1))}`, month: L(`${d.getFullYear()}年${d.getMonth() + 1}月`, `${MON[d.getMonth()]} ${d.getFullYear()}`), year: d.getFullYear() + L('年', '') }[range()]; };
const box_rest = () => $('acts').classList.toggle('rest', on(IDLE)); // 什么都没做时，直接点就行，不用“同时做”
function drawList() {
  if (sorted) return;
  const now = Date.now(), w = Store.totals(st, from(), to(), now);
  $('span').textContent = view === 'stat' ? L('点一件，开始做', 'Click one to start') : spanName() + L('用时', '');
  box_rest();
  const live = st.activities.filter((v) => !v.archived), box = $('acts');
  const key = live.map((v) => [v.id, v.name, v.color].join()).join('|');
  if (box.dataset.key !== key) { // 只有事项本身变了才重建，避免每秒打断悬停
    box.dataset.key = key;
    box.replaceChildren(...live.map((v) => {
      const m = el('button', 'm'); m.innerHTML = DOTS; m.title = L('改名、换颜色、移除', 'Rename, recolor, remove'); m.setAttribute('aria-label', L(`修改 ${v.name}`, `Edit ${v.name}`));
      const nameBox = el('b', '', v.name);
      const r = el('div', `act k${v.color}`, sw(v.id), el('span', 'w', el('span', 'n', nameBox), el('span', 't num')), el('span', 'ctl', v.id === IDLE ? null : el('button', 'j'), m));
      r.title = v.name; // 按钮会盖住长名字的结尾，停一会儿能看到全名
      r.dataset.id = v.id; r.tabIndex = 0; r.setAttribute('role', 'button');
      return r;
    }));
  }
  for (const r of box.children) {
    const id = r.dataset.id, t = r.querySelector('.t'), did = id !== IDLE && w[id] >= 1000, s = did && view !== 'stat' ? long(w[id]) : '', j = r.querySelector('.j'), is = on(id);
    r.classList.toggle('is', is); r.classList.toggle('none', !did && !is); r.classList.toggle('on', id === lit); r.classList.toggle('only', id === only); // 统计页右边已经写了时间，左边不再写一遍
    if (j) { const x = is ? L('停下', 'Stop') : L('同时做', 'Also do'); if (j.textContent !== x) j.textContent = x; }
    if (t.textContent !== s) t.textContent = s;
  }
  const gone = st.activities.filter((v) => v.archived);
  $('goneBox').hidden = !gone.length; $('old').textContent = L(`已移除的事（${gone.length}）`, `Removed (${gone.length})`); const past = gone.reduce((x, v) => x + (w[v.id] || 0), 0); if (past >= 1000) $('old').append(el('span', 'num', long(past))); $('gone').hidden = !showGone;
  if ($('gone').children.length !== gone.length) $('gone').replaceChildren(...gone.map((v) => { const b = el('button', '', el('span', '', v.name), el('span', '', L('放回', 'Put back'))); b.dataset.id = v.id; b.onclick = () => api.act('restore', v.id); return b; }));
}
function light(id) {
  if (id === lit) return;
  lit = id;
  document.querySelectorAll('.b, .side, .act').forEach((b) => b.classList.toggle('on', !!id && b.dataset.id === id));
}

function title() {
  const a = new Date(from()), b = new Date(addDays(to(), -1)), y = a.getFullYear() + L('年', ''), y2 = b.getFullYear(), one = a.getMonth() === b.getMonth();
  if (lang === 'en') { const yr = y2 === new Date().getFullYear() ? '' : `, ${y2}`; $('title').textContent = { day: `${WD[a.getDay()]}, ${md(a)}${yr}`, week: `${md(a)}${+y === y2 ? '' : `, ${y}`} – ${one ? b.getDate() : md(b)}${+y === y2 ? yr : `, ${y2}`}`, month: `${a.toLocaleString('en', { month: 'long' })} ${y}`, year: y }[range()]; return; }
  $('title').textContent = range() === 'day' ? `${y}${md(a)}　${WD[a.getDay()]}` : range() === 'week' ? `${y}${md(a)} – ${one ? b.getDate() + '日' : md(b)}` : range() === 'month' ? `${y}${a.getMonth() + 1}月` : y;
}
const prevName = (k, isNow) => L({ day: '前一天', week: '上一周', month: '上个月', year: '上一年' }, isNow ? { day: 'yesterday', week: 'last week', month: 'last month', year: 'last year' } : { day: 'the day before', week: 'the week before', month: 'the month before', year: 'the year before' })[k];
// 顶上一行：一共多久、跟上一段比、平均每天、其中同时做的
const daysIn = (l) => { const s = new Set(); for (const [a, e] of Store.union(l)) for (let d = dayStart(a); d < e; d = addDays(d, 1)) s.add(d); return s.size; };
function drawBrief() {
  const now = Date.now(), a = from(), z = to(), isNow = now >= a && now < z, l = cut(a, z, now), total = Store.real(l), box = $('brief');
  // 进行中的一周跟上一周的同一时刻比，不拿半周去比整周
  const before = Store.real(cut(shift(range(), a, -1), isNow ? Math.min(a, shift(range(), now, -1)) : a, now)), diff = total - before;
  const prev = prevName(range(), isNow), used = view === 'day' ? 0 : daysIn(l), both = only ? 0 : Store.together(l);
  const parts = [['all', L('一共', 'Total'), long(total)]], same = Math.abs(diff) < MIN;
  if (before >= 1000) parts.push(['cmp', L(`比${prev}${isNow ? '同一时刻' : ''}${same ? '持平' : diff > 0 ? '多' : '少'}`, `${same ? 'same as' : 'vs.'} ${prev}${isNow ? ' by now' : ''}`), same ? '' : L('', diff > 0 ? '+' : '−') + long(Math.abs(diff))]);
  if (used > 1) parts.push(['avg', L('平均每天', 'Daily average'), long(total / used), L(`有记录的 ${used} 天`, `over ${used} days`)]);
  if (both >= 5 * MIN) parts.push(['both', L('其中同时做几件', 'In parallel'), long(both)]);
  const key = [only, only && nameOf(only), only && act(only).color, ...parts.map((p) => p[0] + p[1] + (p[3] || ''))].join('|');
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    const chip = only && el('button', 'chip ' + K(only), sw(only), el('span', '', nameOf(only)), el('span', 'no', L('看全部', 'Show all')));
    if (chip) chip.onclick = () => look(null);
    box.replaceChildren(...[chip, ...parts.map(([c, k, , more]) => el('span', c, k ? el('span', '', k) : null, el('span', 'num'), more ? el('span', '', more) : null))].filter(Boolean));
  }
  parts.forEach(([c, , v]) => { const x = box.querySelector(`.${c} > .num`); if (x.textContent !== v) x.textContent = v; });
}
function look(id) { closePop(); only = id; tip(); draw(); }

function draw() {
  if (!st) return;
  if (only && !st.activities.some((x) => x.id === only)) only = null;
  drawNow(); drawList(); title(); drawBrief();
  $('cal').hidden = view === 'stat'; $('stats').hidden = view !== 'stat';
  $('mode').querySelectorAll('button').forEach((b) => { b.classList.toggle('sel', b.dataset.v === view); b.setAttribute('aria-pressed', b.dataset.v === view); });
  const n = Date.now(); $('today').classList.toggle('here', n >= from() && n < to());
  $('zoom').hidden = !scaled(); $('zoom').classList.toggle('in', zoomed > 1);
  if (view === 'stat') { drawStats(); return; }
  if (busy) return;
  const mo = view === 'month';
  $('month').hidden = !mo; $('days').hidden = view !== 'week'; $('split').hidden = mo;
  if (mo) drawMonth(); else { fit(); drawGrid(); $('days').style.paddingRight = $('scroll').offsetWidth - $('scroll').clientWidth + 'px'; }
}

// ———————————————— 改了什么，随手撤销 ————————————————
let said = null, sayTimer = 0;
function say(text, rev) {
  clearTimeout(sayTimer); said = rev ?? null; $('said').hidden = !text; if (!text) return;
  $('said').firstChild.textContent = text; $('undo').hidden = rev == null; sayTimer = setTimeout(() => say(), rev == null ? 2000 : 8000);
}
async function change(text, ...a) { const r = await api.act(...a); if (r) say(text, st.rev); return r; }
async function undo() { say((await api.act('undo')) ? L('已撤销', 'Undone') : L('没有可以撤销的', 'Nothing to undo')); }
const start = (id) => change(id === IDLE ? L('都停下了', 'Everything stopped') : st.live.length > 1 ? L(`只做“${nameOf(id)}”，其余停下了`, `Only “${nameOf(id)}” now, the rest stopped`) : on(IDLE) ? L(`开始做“${nameOf(id)}”`, `Started “${nameOf(id)}”`) : L(`换成了“${nameOf(id)}”`, `Switched to “${nameOf(id)}”`), 'switchTo', id);
$('undo').onclick = undo;

// ———————————————— 加、改名、换颜色、排序 ————————————————
$('add').onclick = () => {
  const i = el('input'), w = el('div', 'adding', i); i.maxLength = 60; i.spellcheck = false; i.setAttribute('autocorrect', 'off'); i.placeholder = L('写下名字，按回车', 'Name it, press Enter');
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
    const colors = el('div', 'colors', ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => { const b = el('button', `k${n}${n === a.color ? ' is' : ''}`); b.setAttribute('aria-label', L(`颜色 ${n}`, `Color ${n}`)); b.onclick = () => { api.act('recolor', id, n); colors.querySelectorAll('button').forEach((x) => x.classList.toggle('is', x === b)); }; return b; }));
    const rm = el('button', 'o plain', L('从列表移除，记录保留', 'Remove from the list, records stay')); rm.onclick = () => { i.onblur = null; closePop(); api.act('archive', id); };
    const see = el('button', 'o plain', only === id ? L('看全部', 'Show all') : L('只看这件事的记录', 'Show only this one')); see.onclick = () => { save(); i.onblur = null; look(only === id ? null : id); };
    kids.push(colors, el('hr'), see, rm);
  }
  $('pop').replaceChildren(...kids); place(anchor); i.focus(); i.select();
}

$('acts').addEventListener('pointerdown', (e) => {
  const r = e.target.closest('.act');
  if (e.button || !r || e.target.closest('.m, .j')) return;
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
    if (!on) { start(id); return; }
    const ids = all.map((x) => x.dataset.id); ids.splice(i0, 1); ids.splice(to, 0, id);
    sorted = false; $('acts').classList.remove('sorting'); $('acts').dataset.key = '';
    const m = new Map(st.activities.map((v) => [v.id, v]));
    st.activities = ids.map((v) => m.get(v)).concat(st.activities.filter((v) => !ids.includes(v.id)));
    drawList(); api.act('reorder', st.activities.map((v) => v.id));
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
$('acts').addEventListener('click', (e) => { const j = e.target.closest('.j'); if (j) { const id = j.closest('.act').dataset.id; return change(on(id) ? L(`停下了“${nameOf(id)}”`, `Stopped “${nameOf(id)}”`) : L(`“${nameOf(id)}”也在做了`, `Also doing “${nameOf(id)}”`), 'toggle', id); } const m = e.target.closest('.m'); if (m) popAct(m.closest('.act').dataset.id, m); });
$('acts').addEventListener('contextmenu', (e) => { const r = e.target.closest('.act'); if (r) { e.preventDefault(); popAct(r.dataset.id, r); } });
$('acts').addEventListener('keydown', (e) => { const r = e.target.closest('.act'); if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); start(r.dataset.id); } });
addEventListener('pointerover', (e) => {
  if (busy || sorted || sel) return;
  const x = e.target.closest && e.target.closest('.b, .side, .act'); light(x ? x.dataset.id : null);
});
$('cols').addEventListener('pointermove', (e) => {
  const b = e.target.closest('.b, .side');
  if (!b || busy || sel) return tip();
  const more = b.dataset.run ? L('到点自动停下', 'Stops by itself') : b.dataset.plan ? L('到点自动换成这件', 'Switches by itself when it’s time') : '';
  tip(e.clientX, e.clientY, [el('b', '', b.dataset.ask ? L('离开了，在做什么？', 'What were you doing?') : nameOf(b.dataset.id)), el('div', 'num', `${clock(+b.dataset.s)} – ${b.dataset.live ? L('现在', 'now') : clock(+b.dataset.e)}${GAP}${dur((b.dataset.live ? Date.now() : +b.dataset.e) - b.dataset.s)}`), ...(more ? [el('div', '', more)] : [])]);
});
$('cols').addEventListener('pointerleave', () => tip());

// ———————————————— 在日历上修改 ————————————————
const readTime = (v, near) => { // 接受 9:05、09:05:30、0905、090530
  const m = v.trim().replace(/[：.\s]/g, ':').match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/) || v.trim().match(/^(\d{2})(\d{2})(\d{2})?$/);
  if (!m || +m[1] > 23 || +m[2] > 59 || +(m[3] || 0) > 59) return null;
  const d = new Date(near); d.setHours(+m[1], +m[2], +(m[3] || 0), 0); return +d;
};
function popBlock(o, anchor, x) {
  sel = o; busy = true; mark(); light(null); tip();
  const p = $('pop'), A = el('input', 'num'), B = el('input', 'num'), len = el('span', 'len num');
  const show = () => { if (o.ghost) o.ghost(); A.value = clock(o.s); B.value = o.live ? L('现在', 'now') : clock(o.e); len.textContent = dur((o.live ? Date.now() : o.e) - o.s); A.classList.remove('bad'); B.classList.remove('bad'); };
  B.disabled = !!(o.live || o.ask); A.disabled = !!(o.ask || o.run);
  A.setAttribute('aria-label', L('开始时间', 'Start time')); B.setAttribute('aria-label', L('结束时间', 'End time'));
  const apply = (inp) => {
    const s = readTime(A.value, o.s), e = o.live ? Date.now() : readTime(B.value, o.e);
    if (s === Math.floor(o.s / 1000) * 1000 && (o.live || e === Math.floor(o.e / 1000) * 1000)) return show();
    const s2 = s != null && Math.floor(o.s / 1000) * 1000 === s ? o.s : s, e2 = e != null && Math.floor(o.e / 1000) * 1000 === e ? o.e : e;
    return commit(inp, s2, e2);
  };
  const commit = async (inp, s2, e2) => {
    const now = Date.now(), ok = s2 != null && e2 != null && (o.run ? e2 > now : o.plan ? s2 > now && e2 - s2 >= MIN : e2 - s2 >= 1000 && e2 <= now); // 安排只能在以后，记录只能在以前
    if (!ok) { inp.classList.add('bad'); return; }
    if (o.plan && o.block) { if (!(await (o.run ? change(L('改了时间', 'Time changed'), 'until', o.id, e2) : change(L('改了时间', 'Time changed'), 'replan', o.id, o.s, o.id, s2, e2)))) { inp.classList.add('bad'); return; } }
    else if (o.block) { if (!(await change(L('改了时间', 'Time changed'), 'retime', o.id, o.s, s2, e2))) { inp.classList.add('bad'); return; } }
    o.s = s2; if (!o.live) o.e = e2; show();
    if (o.block && sel === o) { drawGrid(); mark(); }
  };
  // 一格 5 分钟，不用瞄准；连点几下也一格一格来
  let turn = Promise.resolve();
  const step = (i, dir) => (turn = turn.then(() => {
    if (sel !== o) return;
    const now = Date.now(), top = i === A, others = Store.runs(Store.all(st, now)).concat(st.plans).filter((v) => v.id !== IDLE && !(o.block && v.id === o.id && v.s === o.s));
    let t = Store.nudge(top ? o.s : o.e, dir, others.flatMap((v) => [v.s, v.e]));
    if (o.plan && !o.run && top) t = Math.max(t, soon(now)); if (!o.plan) t = Math.min(t, now);
    return top ? commit(A, t, o.live ? now : o.e) : commit(B, o.s, t);
  }));
  const row = (name, i) => { const b = (dir) => { const x = el('button', 'ic', dir > 0 ? '+' : '−'); x.disabled = i.disabled; x.title = dir > 0 ? L('晚 5 分钟（↑）', '5 min later (↑)') : L('早 5 分钟（↓）', '5 min earlier (↓)'); x.setAttribute('aria-label', name + (dir > 0 ? L('晚 5 分钟', ' 5 min later') : L('早 5 分钟', ' 5 min earlier'))); x.onclick = () => step(i, dir); return x; }; return [el('span', 'lb', name), b(-1), i, b(1)]; };
  for (const i of [A, B]) { i.onfocus = () => i.select(); i.onchange = () => apply(i); i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(i, e.key === 'ArrowUp' ? 1 : -1); } if (e.key === 'Enter') i.blur(); if (e.key === 'Escape') { i.onchange = null; closePop(); } }; }
  show();
  const when = el('div', 'when', ...row(L('开始', 'Start'), A), ...row(L('结束', 'End'), B), len);
  if (o.run) { // 正在做的这件，剩下的那截：只改几点停
    const go = el('button', 'o plain', L('到点不停，一直记', 'Don’t stop, keep going')); go.onclick = () => { closePop(); change(L('到点不会停了', 'It won’t stop by itself now'), 'until', o.id, null); };
    p.replaceChildren(when, el('p', 'hint', L('到结束时间自动停下', 'Stops by itself at the end time')), el('hr'), go); place(anchor, x); return;
  }
  const kids = [when, o.plan ? el('p', 'hint', L('到点自动换成', 'When it’s time, switch to')) : null, ...st.activities.filter((v) => (!v.archived && (v.id !== IDLE || o.ask)) || v.id === o.id).map((v) => {
    const b = el('button', `o k${v.color}${v.id === o.id ? ' is' : ''}`, sw(v.id), v.name);
    const set = L(`到 ${hm(o.s)} 会换成“${v.name}”`, `Will switch to “${v.name}” at ${hm(o.s)}`);
    if (o.plan) b.onclick = () => { closePop(); if (!o.block) change(set, 'plan', o.s, o.e, v.id); else if (v.id !== o.id) change(set, 'replan', o.id, o.s, v.id, o.s, o.e); };
    else b.onclick = () => { closePop(); if (o.ask) change(L(`补记了“${v.name}”`, `Logged “${v.name}”`), 'answerGap', v.id); else if (!o.block) change(L(`补记了“${v.name}”`, `Logged “${v.name}”`), 'paint', o.s, o.e, v.id); else if (v.id !== o.id) change(L(`改成了“${v.name}”`, `Changed to “${v.name}”`), 'reassign', o.id, o.s, v.id); };
    if (!o.block || v.id === o.id) return b;
    const j = el('button', 'j', o.plan ? L('同时做', 'Also do') : L('同时做', 'Also did')); j.title = o.plan ? L('到时候两件一起做', 'Do both at that time') : L('那段时间两件一起做，都记上', 'Did both at that time, log both'); j.onclick = () => { closePop(); if (o.plan) change(set, 'plan', o.s, o.e, v.id); else change(L(`补上了“${v.name}”`, `Added “${v.name}” to that time`), 'reassign', o.id, o.s, v.id, true); };
    return el('div', 'pair', b, j);
  })];
  if (o.block) { const c = el('button', 'o plain', o.plan ? L('取消这个安排', 'Cancel this plan') : L('清除这段记录', 'Clear this entry')); c.onclick = () => { closePop(); if (o.plan) change(L('取消了这个安排', 'Plan cancelled'), 'unplan', o.id, o.s); else change(L('清除了这段记录', 'Entry cleared'), 'erase', o.id, o.s); }; kids.push(el('hr'), c); }
  p.replaceChildren(...kids.filter(Boolean)); place(anchor, x);
}
function place(anchor, px) { // px：日视图里一段横跨整页，就在点的地方旁边弹出
  const p = $('pop'); p.hidden = false; p.style.maxHeight = innerHeight - 16 + 'px';
  const r = anchor.getBoundingClientRect(), q = p.getBoundingClientRect();
  let x = (px ?? r.right) + 8; if (x + q.width > innerWidth - 8) x = (px ?? r.left) - q.width - 8; if (x < 8) x = Math.min(r.left + 40, innerWidth - q.width - 8);
  p.style.left = Math.max(8, x) + 'px'; p.style.top = Math.max(8, Math.min(innerHeight - q.height - 8, Math.max(r.top, 60))) + 'px';
}
function closePop() { if ($('pop').hidden) return; const f = document.activeElement; if (f && $('pop').contains(f)) f.blur(); $('pop').hidden = true; sel = null; busy = false; draw(); }

const soon = (now) => Math.ceil(now / MIN) * MIN + MIN; // 安排最早从一分钟以后开始：拖到“现在”就会立刻换过去，来不及反悔
const snapTo = (day, y, now) => {
  const m = fold && y < Y(fold[1]) && y > Y(fold[0]) ? fold[1] : minAt(y), grid = HOUR >= 180 ? 1 : 5, near = []; // 收起的那截里分不出几点，就停在它的边上
  for (const v of Store.all(st, now).concat(st.plans)) if (v.id !== IDLE) for (const t of [v.s, v.e]) if (t > day && t < addDays(day, 1)) near.push(t);
  const hit = near.find((t) => Math.abs(yOf(t, day) - Y(m)) < 5); // 靠近已有的边就对齐过去，精确到秒，不留缝
  return hit ?? timeAt(day, Math.max(0, Math.min(1440, Math.round(m / grid) * grid)));
};
$('cols').addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const h = e.target.closest('.h'), b = e.target.closest('.b, .side'), col = e.target.closest('.col');
  if (!$('pop').hidden) { closePop(); return; }
  if (!col) return;
  const day = +col.dataset.day, now = Date.now(), y = (ev) => ev.clientY - $('cols').getBoundingClientRect().top;
  let move = null, up;
  // 点到的那段空当，整个选上
  const fill = () => {
    const t = timeAt(day, minAt(y(e))), plan = t > now, taken = Store.all(st, now).concat(st.plans, st.live.filter((v) => v.till > now).map((v) => ({ id: v.id, s: now, e: v.till })));
    const r = Store.blank(taken, t, plan ? Math.max(day, soon(now)) : day, plan ? addDays(day, 1) : Math.min(now, addDays(day, 1)), day); if (!r) return false;
    const [o, g] = draft(...r, plan); popBlock(o, g, view === 'day' ? e.clientX : undefined); return true;
  };
  const draft = (s, t, plan, g) => {
    if (!g) { g = el('div', 'b k0 sel new' + (plan ? ' plan' : ''), el('div', 'x num')); col.append(g); }
    const o = { s, e: t, plan, ghost() { const a = yOf(this.s, day); g.style.top = a + 'px'; g.style.height = Math.max(2, yOf(this.e, day) - a) + 'px'; g.firstChild.textContent = parseFloat(g.style.height) < 20 ? '' : dur(this.e - this.s); g.dataset.s = this.s; } }; o.ghost(); return [o, g];
  };
  const open = () => { const d = b.dataset; popBlock(d.ask ? { ask: true, s: +d.s, e: +d.e } : { block: true, live: !!d.live, plan: !!d.plan, run: !!d.run, s: +d.s, e: +d.e, id: d.id }, b, view === 'day' && b.matches('.b') ? e.clientX : undefined); };
  if (b && h) { // 拖边缘
    const id = b.dataset.id, s = +b.dataset.s, end = +b.dataset.e, isTop = h.classList.contains('top'), plan = !!b.dataset.plan, run = !!b.dataset.run, y0 = e.clientY; let r = null, on = false;
    const copy = JSON.stringify({ ...st, sessions: st.sessions.filter((v) => v.e > from() - DAY && v.s < to() + DAY) });
    move = (ev) => {
      if (!on && Math.abs(ev.clientY - y0) < 3) return;
      on = busy = true; document.body.classList.add('sizing');
      const t = plan ? Math.max(soon(now), snapTo(day, y(ev), now)) : Math.min(now, snapTo(day, y(ev), now)), least = plan ? 5 * MIN : 1000; // 安排留在以后，记录留在以前
      r = isTop ? [Math.min(t, end - least), end] : [s, Math.max(t, s + least)]; if (plan && isTop) r[0] = Math.max(Math.min(s, soon(now)), r[0]);
      const c = new Store(JSON.parse(copy), now); if (run) c.until(id, r[1], now); else if (plan) c.replan(id, s, id, r[0], r[1], now); else c.retime(id, s, r[0], r[1], now); drawGrid(c.d);
      tip(ev.clientX, ev.clientY, [el('div', 'num', `${clock(r[0])} – ${b.dataset.live ? L('现在', 'now') : clock(r[1])}${GAP}${dur(r[1] - r[0])}`)]);
    };
    up = () => { busy = false; tip(); document.body.classList.remove('sizing'); if (on && r) change(L('改了时间', 'Time changed'), ...(run ? ['until', id, r[1]] : plan ? ['replan', id, s, id, ...r] : ['retime', id, s, ...r])); else if (on) draw(); else { const q = b.getBoundingClientRect(); if (b.matches('.tiny') || (e.clientY >= q.top && e.clientY < q.bottom) || !fill()) open(); } }; // 没拖动就是点了一下：点在外面伸出来的那点上，算点空白
  } else if (b) {
    up = open;
  } else { // 在空白处拖出一段：现在以前是补记，以后是安排。从哪边开始拖就留在哪边，拖过头不会变成另一种
    const plan = timeAt(day, minAt(y(e))) > now, side = (t) => (plan ? Math.max(soon(now), t) : Math.min(now, t)), t0 = side(snapTo(day, y(e), now)); let o = null, g = null, px;
    move = (ev) => {
      px = ev.clientX;
      const t1 = side(snapTo(day, y(ev), now)), s = Math.min(t0, t1), t = Math.max(t0, t1);
      if (t - s < MIN || Math.abs(ev.clientY - e.clientY) < 4) { if (g) g.remove(); g = o = null; return; }
      busy = true; [o, g] = draft(s, t, plan, g);
      tip(ev.clientX, ev.clientY, [el('div', 'num', `${clock(s)} – ${clock(t)}${GAP}${dur(t - s)}`), ...(plan ? [el('div', '', L('安排：到点自动切换', 'Plan: switches by itself'))] : [])]);
    };
    up = (ev) => {
      tip();
      if (o) return popBlock(o, g, view === 'day' ? px : undefined);
      busy = false; if (Math.abs(ev.clientY - e.clientY) < 4) fill();
    };
  }
  const done = (ev) => { if (move) removeEventListener('pointermove', move); removeEventListener('pointerup', done); up(ev); };
  if (move) addEventListener('pointermove', move);
  addEventListener('pointerup', done);
});
addEventListener('pointerdown', (e) => { if (!$('pop').hidden && !e.target.closest('#pop') && !e.target.closest('#cols')) closePop(); }, true);
{ let h = 0; new ResizeObserver(() => { const n = $('scroll').clientHeight; if (n && n !== h && !busy) { h = n; draw(); } }).observe($('scroll')); } // 顶上那行字折行也会挤到日历，跟着重算
addEventListener('resize', () => { pixelSize(); closePop(); draw(); });

// ———————————————— 翻页、缩放 ————————————————
function go(n) { closePop(); const now = Date.now(); at = n === 0 ? now : shift(range(), from(), n); if (now >= from() && now < to()) at = now; draw(); if (n === 0) toNow(); } // 翻回这一周、这个月，就还落在今天
function setView(v) { const was = view; if (v === was) return draw(); closePop(); view = v; zoomed = 1; tip(); keep(); draw(); }
const scaled = () => view === 'day' || view === 'week';
// 按窗口高度算出一小时多高：不放大时，24 小时正好一页
let ruled = '', nightly = null;
// 这几天里用到了哪几个钟点，没用到的凌晨收起来
function empty() {
  const now = Date.now(), a = from(), z = to(), used = new Set(), use = (s, e) => { for (let d = dayStart(Math.max(s, a)); d < Math.min(e, z); d = addDays(d, 1)) for (let h = Math.floor(minuteOf(s, d) / 60); h < 24 && h * 60 < minuteOf(e, d); h++) used.add(h); };
  for (const v of Store.all(st, now).concat(st.plans, st.gap ? [st.gap] : [])) if (v.id !== IDLE && v.e > a && v.s < z) use(v.s, v.e);
  if (now >= a && now < z) { const h = new Date(now).getHours(); used.add(h).add(h + 1); }
  return Store.night(used);
}
function fit() {
  nightly = empty(); fold = nightly && !unfold ? nightly.map((h) => h * 60) : null;
  const d = devicePixelRatio || 1, room = $('scroll').clientHeight - 2 * PAD - (fold ? FOLD : 0), one = Math.max(8, Math.floor((room / (24 - (fold ? (fold[1] - fold[0]) / 60 : 0))) * d) / d); // 对齐到整像素，横线才不会粗细不一
  zoomed = Math.max(1, Math.min(1200 / one, zoomed)); HOUR = one * zoomed;
  $('scroll').classList.toggle('in', zoomed > 1);
  const key = [HOUR, nightly, unfold, lang].join(); if (ruled !== key) { ruled = key; hours(); }
}
// 放大以后才用得上：看得到今天就停在现在；看以前的某一天，停在那天第一段
function toNow() {
  if (zoomed === 1) return;
  const now = Date.now(), first = view === 'day' && (now < from() || now >= to()) && cut(from(), to(), now).sort((a, b) => a.s - b.s)[0], h = $('scroll').clientHeight;
  $('scroll').scrollTop = Math.max(0, first ? yOf(first.s, from()) - 24 : yOf(now, dayStart(now)) - h * 0.6);
}
function zoom(k, y) {
  const box = $('scroll'), r = box.getBoundingClientRect(), off = y == null ? box.clientHeight / 2 : y - r.top, was = zoomed, l = $('nowline');
  // 从全天按按钮放大：对准现在，看以前就对准那几天的第一段
  const pos = y == null && was === 1 ? (l ? minAt(parseFloat(l.style.top)) : cut(from(), to(), Date.now()).map((v) => minuteOf(v.s, dayStart(v.s))).sort((a, b) => a - b)[0] ?? 720) : minAt(box.scrollTop + off - PAD);
  zoomed = zoomed * k < 1.05 ? 1 : zoomed * k; closePop(); draw(); if (zoomed !== was) box.scrollTop = Y(pos) + PAD - off;
}
function hours() {
  $('grid').style.height = Y(1440) + 'px';
  $('rules').replaceChildren(...Array.from({ length: 24 }, (_, h) => h * 60).filter((m) => !fold || m <= fold[0] || m >= fold[1]).map((m) => { const i = el('i'); i.style.top = Y(m) + 'px'; return i; }));
  const f = $('fold'), name = nightly && nightly.map((h) => h + ':00').join(' – '); f.hidden = !nightly; f.className = unfold ? 'open' : '';
  if (nightly) { f.style.top = Y(nightly[0] * 60) + 'px'; f.textContent = unfold ? L('收起', 'Fold') : L(`${name}　没有记录`, `${name} · nothing logged`); f.title = unfold ? L(`收起 ${name}，地方留给白天`, `Fold ${name} to give the day more room`) : L('点一下展开', 'Click to unfold'); }
  const st = [5, 10, 15, 30, 60, 120, 180].find((m) => (m / 60) * HOUR >= (m < 60 ? 40 : 19)) || 240, kids = [];
  for (let m = st; m < 1440; m += st) { if (fold && m > fold[0] && m < fold[1]) continue; const s = el('span', 'num', `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`); s.style.top = Y(m) + 'px'; kids.push(s); }
  $('hours').replaceChildren(...kids);
}
$('fold').onclick = () => { closePop(); unfold = !unfold; keep(); draw(); };
$('prev').onclick = () => go(-1); $('next').onclick = () => go(1); $('today').onclick = () => go(0);
$('mode').onclick = (e) => e.target.dataset.v && setView(e.target.dataset.v);
$('zoom').onclick = (e) => { const b = e.target.closest('button'); if (b) zoom(b.dataset.z === '0' ? 0 : b.dataset.z > 0 ? 2 : 0.5); };
$('scroll').addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); if (!busy) zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 180), e.clientY); } }, { passive: false });
{ let last = 1; const g = (e) => { e.preventDefault(); if (e.type === 'gesturechange' && !busy) zoom(e.scale / last, e.clientY); last = e.type === 'gesturechange' ? e.scale : 1; }; for (const t of ['gesturestart', 'gesturechange']) $('scroll').addEventListener(t, g, { passive: false }); } // Mac 触控板两指捏合
for (const id of ['scroll', 'stats']) $(id).addEventListener('scroll', () => tip(), { passive: true });
$('days').onclick = (e) => { const d = e.target.closest('.day'); if (d && view === 'week') { at = +d.dataset.day; setView('day'); } };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); closePop(); undo(); }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') { if ($('pop').hidden && only) look(null); else closePop(); }
  if (e.key === 'ArrowLeft') go(-1);
  if (e.key === 'ArrowRight') go(1);
});

let theme = '';
for (const t of THEME_IDS) { const b = el('button', '', L(THEMES[t].name, THEMES[t].en)); b.dataset.t = t; b.onclick = () => api.act('theme', t); $('themes').append(b); }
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
api.on('state', (v) => { if (v.lang && v.lang !== lang) { sessionStorage.lang = v.lang; location.reload(); return; } if (first) setTimeout(() => invoke('show_main'), 30); st = v; setTheme(v.theme); first = false; if (said != null && said !== v.rev) say(); draw(); }); // 别处又改了记录，就不再提示撤销上一步
api.on('note', (n) => say({ start: L(`${hm(n.t)}，帮你换成了“${n.name}”`, `${hm(n.t)}, switched to “${n.name}” for you`), end: L(`${hm(n.t)} 到了，“${n.name}”先到这里`, `It’s ${hm(n.t)}, that’s it for “${n.name}”`), past: L(`你不在的时候，按安排记好了“${n.name}”`, `Logged “${n.name}” as planned while you were away`) }[n.kind], n.rev));
api.on('view', (v) => { if (v === 'add') $('add').click(); });
// 每秒走一次：正在做的那块、列表里的时间、日历上正在长的那一段
let drawn = Date.now(); // 年、月不用每秒重画，一分钟一次
setInterval(() => {
  if (!st || document.hidden) return;
  drawNow(); drawList(); drawBrief();
  if (view === 'stat' || view === 'month') { if (!busy && Date.now() - drawn > MIN) { drawn = Date.now(); draw(); } return; }
  if (busy || Date.now() < from() || Date.now() >= to()) return;
  const now = Date.now(), day = dayStart(now), y = yOf(now, day), l = $('nowline'), m = minuteOf(now, day);
  if (!l || (fold && m > fold[0] && m < fold[1]) || +l.parentNode.dataset.day !== day) return draw();
  l.style.top = y + 'px';
  for (const b of l.parentNode.querySelectorAll('.b.live')) { const top = parseFloat(b.style.top); if (y - top >= LINE() !== !!b.querySelector('.x') || (view === 'day' && y - top < LINE() && now - b.dataset.s >= MIN && !l.parentNode.querySelector('.side.live'))) return draw(); b.style.height = Math.max(2, y - top) + 'px'; const r = b.querySelector('.r'); if (r && view === 'week') r.textContent = brief(now - b.dataset.s); if (r && view === 'day') r.textContent = span2(+b.dataset.s, now, true, day); }
  for (const b of l.parentNode.querySelectorAll('.b.run')) { b.style.height = Math.max(2, parseFloat(b.style.top) + parseFloat(b.style.height) - y) + 'px'; b.style.top = y + 'px'; }
  for (const b of l.parentNode.querySelectorAll('.side.live')) b.querySelector('.r').textContent = long(now - b.dataset.s);
  const h = [...$('days').children].find((x) => +x.dataset.day === day); if (h) h.querySelector('.num').textContent = brief(Store.real(cut(day, addDays(day, 1), now)));
}, 1000);

// 等监听都登记好，再向 host.js 要数据，否则发来的数据会丢，窗口就一直空着；没收到就隔一会儿再要。画好第一屏再让窗口露面
(async () => { await Promise.allSettled(wired); while (first) { emit('main-ready'); await new Promise((r) => setTimeout(r, 1000)); } })();
