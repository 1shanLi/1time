// 小条展开后，"正在做"这一块留在原位长大，其余的从它旁边展开，所以鼠标下面不会突然换成别的按钮。
const $ = (id) => document.getElementById(id);
const card = $('card'), nowEl = $('now'), body = $('body'), nameEl = $('name'), clockEl = $('clock'), subEl = $('sub'), rowsEl = $('rows'), band = $('band'), tools = $('tools'), picks = $('picks'), big = $('big');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let T = THEMES.apple, theme = '';
let g = null, st = null, rows = [], open = false, hold = false, over = null, scroll = 0, timer = 0, press = null, m = { inside: false };
let clockW = 0, adding = false, gone = null, choosing = false, grace = 160;

const spring = (v) => ({ v, to: v, d: 0 });
const P = spring(0), WID = spring(160), LH = spring(300);
let raf = 0, last = 0;
function step(s, dt, k) {
  s.d += (k * k * (s.to - s.v) - 2 * k * s.d) * dt; s.v += s.d * dt;
  if (Math.abs(s.to - s.v) < 0.001 * Math.max(1, Math.abs(s.to)) && Math.abs(s.d) < 0.05) { s.v = s.to; s.d = 0; return true; }
  return false;
}
function frame(t) {
  let left = Math.min(0.05, (t - last) / 1000 || 0.016), done = false; last = t;
  while (left > 0 && !done) { const dt = Math.min(left, 0.004); left -= dt; const a = step(P, dt, 36), b = step(WID, dt, 36), c = step(LH, dt, 36); done = a && b && c; }
  if (still.matches) { for (const s of [P, WID, LH]) { s.v = s.to; s.d = 0; } done = true; }
  draw();
  raf = done ? 0 : requestAnimationFrame(frame);
}
const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
const mix = (a, p) => a[0] + (a[1] - a[0]) * p;

const heightOf = (r) => (r.id === Store.IDLE ? T.idle : T.row);
const listFull = () => rows.reduce((a, r) => a + heightOf(r), 0) + (adding ? T.row : 0) + T.pad;
const roomFor = () => g.max - T.head - T.tools;
const listH = () => Math.min(listFull(), roomFor());
const fullH = () => T.head + T.tools + listH();

function draw() {
  if (!g || !st) return;
  const p = Math.max(0, Math.min(1, P.v)), lh = LH.v, h = mix([T.pill, T.head + T.tools + lh], p), w = mix([WID.v, T.w], p), head = mix([T.pill, T.head], p), ins = T.inset * p;
  card.className = (g.up ? 'up' : 'down') + (p < 0.02 ? ' shut' : '');
  card.style.setProperty('--p', p.toFixed(3));
  Object.assign(card.style, {
    visibility: 'visible', width: w + 'px', height: h + 'px',
    [g.side]: g.inset + 'px', [g.side === 'right' ? 'left' : 'right']: 'auto',
    [g.up ? 'bottom' : 'top']: g.pillV + 'px', [g.up ? 'top' : 'bottom']: 'auto',
    borderRadius: mix(T.round, p) + 'px',
    boxShadow: `0 0 0 .5px var(--edge), 0 ${mix([2, 10], p)}px ${mix([6, 30], p)}px rgba(0,0,0,${mix([0.2, 0.24], p)})`,
  });
  Object.assign(nowEl.style, { height: head - ins + 'px', left: ins + 'px', right: ins + 'px', [g.up ? 'bottom' : 'top']: ins + 'px', [g.up ? 'top' : 'bottom']: 'auto', borderRadius: T.inset ? mix([T.round[0], 20], p) + 'px' : 0 });
  body.style.width = T.w + 'px'; body.style.height = lh + T.tools + 'px';
  body.style[g.up ? 'bottom' : 'top'] = head + 'px'; body.style[g.up ? 'top' : 'bottom'] = 'auto';
  body.style[g.side] = '0'; body.style[g.side === 'right' ? 'left' : 'right'] = 'auto';
  rowsEl.style.height = lh + 'px'; rowsEl.scrollTop = scroll;
  const ns = mix(T.ns, p), cs = mix(T.cs, p), iw = w - ins * 2;
  nameEl.style.transform = `translate(${mix(T.nx, p)}px, ${mix(T.ny, p)}px) scale(${ns})`;
  const two = nameEl.classList.contains('two');
  if (two) nameEl.style.transform = `translate(${mix(T.nx, p)}px, ${mix([4, 10], p)}px)`; // 像素字大，名字长就排两行
  nameEl.style.maxWidth = two ? '196px' : p > 0.5 ? (iw - T.nx[1] * 2 - (theme === 'pixel' ? 190 : theme === 'code' ? 130 : 0)) / ns + 'px' : Math.max(40, WID.v - T.nx[0] - T.cr[0] - clockW - T.gap) + 'px';
  clockEl.style.transform = `translate(${-mix(T.cr, p)}px, ${mix(T.cy, p)}px) scale(${cs})`;
  if (theme === 'apple') { clockEl.style.transformOrigin = '100% 0'; const cw = clockEl.offsetWidth; clockEl.style.transform = `translate(${-(T.cr[0] + (iw - T.cr[0] - 18 - cw * cs) * p)}px, ${mix(T.cy, p)}px) scale(${cs})`; } // Apple 展开后时间靠左
  big.hidden = !T.big; subEl.style.opacity = big.style.opacity = Math.max(0, (p - 0.55) / 0.45);
}

function report() {
  if (!g || !st) return;
  if (note) return api.hit({ rect: noteRect(), open: true, pill: WID.to, pillH: T.pill, panel: T.w, full: T.head + T.tools + listFull() + T.row * 2 });
  const w = open ? T.w : WID.to, h = open ? fullH() : T.pill;
  const x = g.side === 'right' ? g.w - g.inset - w : g.inset, y = g.up ? g.h - g.pillV - h : g.pillV;
  api.hit({ rect: { x, y, w, h }, open, pill: WID.to, pillH: T.pill, panel: T.w, full: T.head + T.tools + listFull() + T.row * 2 });
}
function size() { LH.to = listH(); if (!open && P.v < 0.01) { LH.v = LH.to; LH.d = 0; } }
function setOpen(v) {
  if (open === v) return;
  open = v; P.to = v ? 1 : 0;
  if (v) { size(); LH.v = LH.to; scroll = g.up ? Math.max(0, listFull() - listH()) : 0; render(); showCurrent(); } else { setOver(null); pickStyle(false); gone = null; }
  report(); go();
}
function showCurrent() { // 列表太长要滚动时，保证正在做的那一行看得见
  const el = rowsEl.querySelector('.row.is'); if (!el || listFull() <= listH()) return;
  scroll = Math.max(0, Math.min(listFull() - listH(), el.offsetTop - listH() / 2));
}

const wide = (s) => [...s].reduce((x, c) => x + (c > '\u2e7f' ? 1 : 0.5), 0); // 占几个汉字宽，字母和符号只占半格
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const kind = (id) => 'k' + ((st.activities.find((a) => a.id === id) || {}).color ?? 0);
let shownId = null;

function render() {
  if (!st || !g) return;
  if (st.theme !== theme) applyTheme(st.theme);
  const now = Date.now(), d0 = Store.dayStart(now), sum = Store.totals(st, d0, Store.addDays(d0, 1), now), cur = { id: st.live[0].id, s: Store.since(st, st.live[0]) }, many = st.live.length > 1, on = new Set(st.live.map((v) => v.id)), rest = on.has(Store.IDLE);
  rows = st.activities.filter((a) => !a.archived);
  if (theme === 'pixel') rows = [...rows.filter((a) => a.id === Store.IDLE), ...rows.filter((a) => a.id !== Store.IDLE)]; // 空闲是天台，在最上面
  const nw = rowsEl.querySelector('.new'); let els = [...rowsEl.querySelectorAll('.row:not(.new)')];
  while (els.length > rows.length) els.pop().remove();
  while (els.length < rows.length) { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = `<span class="key"></span><span class="sw"></span><span class="n"><b><span></span>${CIRCLE}</b></span><span class="t num"></span><button class="p"></button><button class="x" ><svg class="i" viewBox="0 0 16 16"><path d="M4.500 4.500l7 7M11.500 4.500l-7 7"/></svg></button>`; nw ? nw.before(r) : rowsEl.append(r); els = [...rowsEl.querySelectorAll('.row:not(.new)')]; } // 正在打字的那一行不能挪动，否则会丢焦点
  let car = null, k = 0;
  rows.forEach((r, i) => {
    const el = els[i], is = on.has(r.id) && !st.gap, t = r.id !== Store.IDLE && sum[r.id] >= 1000 ? Store.long(sum[r.id]) : '', one = wide(r.name) <= 8;
    const cls = `row k${r.color}${is ? ' is' : ''}${over === i || over === 'x' + i || over === 'p' + i ? ' over' : ''}${one ? ' one' : ''}${t ? ' timed' : ''}`;
    if (el.className !== cls) el.className = cls;
    el.dataset.i = i; el.style.height = heightOf(r) + 'px';
    text(el.children[0], r.id === Store.IDLE ? '0' : String(++k)); el.children[1].className = `sw k${r.color}`;
    text(el.children[2].firstChild.firstChild, r.name); text(el.children[3], t);
    const p = el.children[4], x = el.children[5]; // 正在做的可以停下，别的可以加进来同时做；什么都没做时直接点就行，不用这个按钮
    p.hidden = !!st.gap || rest || r.id === Store.IDLE; text(p, is ? L('停下', 'Stop') : L('同时做', 'Also do')); p.classList.toggle('hot', over === 'p' + i);
    x.hidden = is; x.title = L('从列表移除，记录保留', 'Remove from the list, records stay'); x.classList.toggle('hot', over === 'x' + i);
    if (is && !car) car = el;
  });
  $('car').hidden = !car;
  if (car) $('car').style.transform = `translateY(${car.offsetTop + (rows[+car.dataset.i].id === Store.IDLE ? 20 : 0)}px)`;
  $('cable').style.height = listFull() - T.idle + 'px';

  const list = Store.slices(st, d0, Store.addDays(d0, 1), now), all = Store.real(list);
  tools.classList.toggle('msg', !!gone);
  text($('tl'), gone ? L(`已移除 ${gone.name}`, `Removed ${gone.name}`) : L('今天', 'Today')); text($('sum'), gone ? '' : Store.long(all));
  tools.querySelector('[data-go=undo]').hidden = !gone;
  for (const go_ of ['style', 'add', 'cal']) tools.querySelector(`[data-go=${go_}]`).hidden = !!gone;

  const a = st.activities.find((v) => v.id === cur.id) || {}, key = st.gap ? 'gap' : [...on].join(), nm = st.gap ? L('刚才在做什么？', 'What were you doing?') : Store.title(st);
  if (shownId !== key) { nameEl.classList.remove('in'); void nameEl.offsetWidth; if (shownId) nameEl.classList.add('in'); shownId = key; }
  const nc = st.gap ? 'ask k0' : 'k' + a.color; if (nowEl.className !== nc) nowEl.className = nc;
  nameEl.classList.toggle('two', theme === 'pixel' && wide(nm) > 8);
  text(nameEl, nm);
  const ct = Store.dur(st.gap ? st.gap.e - st.gap.s : now - cur.s); text(clockEl, ct);
  const c = sum[cur.id] || 0, more = !rest && c - (now - Math.max(cur.s, d0)) >= 1000, s0 = Store.clock(cur.s);
  text(subEl, st.gap ? { apple: `${L('离开了', 'Away')} ${Store.clock(st.gap.s)} – ${Store.clock(st.gap.e)}`, paper: `${L('离开了', 'away')}\n${Store.clock(st.gap.s)}`, code: `${L('离开', 'away')} ${Store.clock(st.gap.s)}`, pixel: `${L('离开', 'Away')} ${Store.clock(st.gap.s)}` }[theme]
    : many ? { apple: L(`${s0} 起，同时做 ${on.size} 件`, `Since ${s0}, ${on.size} at once`), paper: L(`${s0}\n起`, `since\n${s0}`), code: L(`自 ${s0}`, `since ${s0}`), pixel: L(`${s0} 起`, `Since ${s0}`) }[theme]
    : { apple: L(`${s0} 开始`, `Since ${s0}`) + (st.live[0].till ? L(`，到 ${Store.hm(st.live[0].till)} 停`, `, until ${Store.hm(st.live[0].till)}`) : more ? L(`，今天共 ${Store.long(c)}`, `, ${Store.long(c)} today`) : ''), paper: L(`${s0}\n开始`, `since\n${s0}`), code: L(`自 ${s0}`, `since ${s0}`), pixel: L(`${s0} 起`, `Since ${s0}`) }[theme]);
  if (T.big === 'dots' && (open || P.v > 0)) dots(big, ct, T.w - 36);

  if (open || P.v > 0) {
    const l = Store.lanes(Store.runs(list.filter((v) => v.id !== Store.IDLE))), a0 = l.length ? l[0].s : now, z = Math.max(1, now - a0);
    while (band.children.length > l.length) band.lastChild.remove();
    while (band.children.length < l.length) band.append(document.createElement('i'));
    const pick = typeof over === 'number' && rows[over] ? rows[over].id : null;
    band.classList.toggle('pick', !!pick && l.some((v) => v.id === pick));
    l.sort((p, q) => p.at - q.at); // 跟日历一样：每段画满，同时做的叠在下半边
    l.forEach((v, i) => { const e = band.children[i]; e.className = kind(v.id) + (v.id === pick ? ' hit' : ''); e.style.left = ((v.s - a0) / z) * 100 + '%'; e.style.width = `max(1px, calc(${((v.e - v.s) / z) * 100}% - 1px))`; e.style.top = (v.at / v.of) * 100 + '%'; e.style.height = (1 - v.at / v.of) * 100 + '%'; });
  }
  const q = $('measure'), wOf = (el, t) => { const s = getComputedStyle(el); for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric']) q.style[k] = s[k]; q.textContent = t; return q.getBoundingClientRect().width; };
  clockW = wOf(clockEl, ct.replace(/\d/g, '0'));
  const w = T.nx[0] + (nameEl.classList.contains('two') ? 196 : wOf(nameEl, nameEl.textContent) + 1) + T.gap + clockW + T.cr[0];
  const to = Math.min(T.w, Math.ceil(w));
  if (to !== WID.to) { WID.to = to; report(); go(); }
  if (LH.to !== listH()) { size(); report(); go(); }
}
function applyTheme(t) {
  theme = THEMES[t] ? t : 'apple'; T = THEMES[theme];
  document.documentElement.dataset.theme = theme;
  nameEl.style.fontSize = T.fs + 'px'; clockEl.style.fontSize = T.cfs + 'px';
  for (const e of rowsEl.querySelectorAll('.row:not(.new)')) e.remove();
  picks.querySelectorAll('button').forEach((b) => b.classList.toggle('is', b.dataset.go === 'theme:' + theme));
  WID.to = -1; requestAnimationFrame(() => { render(); size(); LH.v = LH.to; report(); go(); });
}
function setOver(v) {
  if (v === over) return;
  over = v;
  document.querySelectorAll('#tools button, #picks button, #note button').forEach((b) => b.classList.toggle('over', b.dataset.go === v));
  render();
}
// 悬停位置由主进程给出，这里换算成对应的行或按钮
function what(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  const b = el.closest('[data-go]'), r = el.closest('.row');
  if (b) return b.dataset.go;
  if (!r || r.classList.contains('new')) return null;
  // “同时做 / 停下”上下整行高都算点中：差几个像素就变成只做这一件，别的全停，太容易误伤
  const p = r.querySelector('.p').getBoundingClientRect(), onP = p.width && x >= p.left - 4 && x <= p.right;
  return el.closest('.x') ? 'x' + r.dataset.i : onP ? 'p' + r.dataset.i : +r.dataset.i;
}

// ———— 在面板里直接加、删、换风格 ————
function startAdd() {
  if (adding) return;
  adding = true;
  const r = document.createElement('div'), i = document.createElement('input');
  i.spellcheck = false; i.setAttribute('autocorrect', 'off'); r.className = 'row new'; r.style.height = T.row + 'px'; i.maxLength = 60; i.placeholder = L('写下名字，按回车', 'Name it, press Enter'); r.append(i); if (theme === 'pixel') rowsEl.append(r); else rowsEl.lastElementChild.before(r);
  size(); render(); scroll = Math.max(0, listFull() - listH()); report(); go();
  api.focus(true); setTimeout(() => i.focus(), 30);
  setTimeout(() => { if (!done && !document.hasFocus()) { stop(false); hold = true; setOpen(false); api.openMain('add'); } }, 500); // 系统不给焦点时，退回大窗口里加
  let done = false;
  const stop = (save) => { if (done) return; done = true; adding = false; const v = i.value; r.remove(); api.focus(false); if (save && v.trim()) api.act('add', v); size(); render(); report(); go(); if (!m.inside) leave(); };
  i.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') { if (!i.value.trim()) return stop(false); api.act('add', i.value); i.value = ''; setTimeout(() => { scroll = Math.max(0, listFull() - listH()); draw(); }, 60); } // 可以连着加
    if (e.key === 'Escape') stop(false);
  };
  i.onblur = () => stop(true);
}
let goneTimer = 0;
function remove(i) {
  const a = rows[i]; if (!a || a.id === Store.IDLE) return;
  api.act('archive', a.id); gone = a; over = null; clearTimeout(goneTimer); goneTimer = setTimeout(() => { gone = null; render(); }, 6000);
}
function pickStyle(v) {
  choosing = v; picks.hidden = !v; tools.hidden = v;
  if (v && !picks.children.length) for (const t of THEME_IDS) { const b = document.createElement('button'); b.dataset.go = 'theme:' + t; b.textContent = L(THEMES[t].name, THEMES[t].en); b.classList.toggle('is', t === theme); picks.append(b); }
}
function command(w) {
  if (w === 'add') return startAdd();
  if (w === 'style') { setOver(null); return pickStyle(true); }
  if (w === 'undo') { if (gone) api.act('restore', gone.id); gone = null; return; }
  if (w.startsWith('theme:')) { grace = 1600; return api.act('theme', w.slice(6)); } // 换风格后面板大小会变，多留一会儿方便接着换
  if (w[0] === 'x') return remove(+w.slice(1));
  if (w[0] === 'p') { const a = rows[+w.slice(1)]; stay(); return a && api.act('toggle', a.id); }
  hold = true; setOpen(false); api.openMain(w);
}

// ———— 到点提醒：小条自己展开成一张卡片，说清换成了什么，几秒后缩回去 ————
const noteEl = $('note'), SHOW = 12e3; let note = null, noteH = 0, noteTimer = 0;
const noteRect = () => ({ x: g.side === 'right' ? g.w - g.inset - T.w : g.inset, y: g.up ? g.h - g.pillV - noteH : g.pillV, w: T.w, h: noteH });
// 从小条的大小慢慢长成整张卡片，或者反过来；光晕等卡片长开了才亮
function grow(out) {
  const y = noteH - T.pill, x = T.w - WID.to, r = ` round ${T.round[0]}px)`, right = g.side === 'right';
  const go = (el, a) => el.animate(out ? a.reverse() : a, { duration: out ? 520 : 900, easing: out ? 'cubic-bezier(.5,0,.3,1)' : 'cubic-bezier(.3,.1,.1,1)', fill: out ? 'forwards' : 'none' });
  const all = [go($('slip'), [{ clipPath: `inset(${g.up ? y : 0}px ${right ? 0 : x}px ${g.up ? 0 : y}px ${right ? x : 0}px` + r }, { clipPath: 'inset(0px 0px 0px 0px' + r }]), go($('glow'), [{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 0.35 }]), go(noteEl, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1 }])];
  return { done: (f) => { all[2].onfinish = () => { f(); for (const a of all) a.cancel(); }; } };
}
function notice(v) {
  clearTimeout(noteTimer);
  if (open || press || adding || !g || !st) { noteTimer = setTimeout(notice, 400, v); return; } // 正在用面板，等收起来再说
  const first = !note, at = Store.hm(v.t), to = v.till && Store.hm(v.till), px = theme === 'pixel'; // 像素字大，说短一点
  note = v; noteEl.hidden = false; noteEl.className = `k${v.color} ${v.kind} ${g.up ? 'up' : 'down'}`;
  text($('ntop'), v.kind === 'past' ? L('你不在的时候', px ? 'While away' : 'While you were away') : v.kind === 'end' ? L('先到这里吧', px ? 'Time to stop' : 'That’s it for now') : L(px ? `${at} 到了` : `${at}，该换一件事了`, `${at}, time for`));
  $('nname').innerHTML = `<b><span></span>${CIRCLE}</b>`; $('nname').firstChild.firstChild.textContent = v.name;
  text($('nsub'), { start: !to ? L('帮你换好了', px ? 'Switched' : 'Switched for you') : L(`帮你换好了，到 ${to}`, px ? `Until ${to}` : `Switched for you, until ${to}`), end: px ? L('歇一会儿', 'Take a break') : L(`${at} 到了，歇一会儿`, `It’s ${at}, take a break`), past: px ? `${at} – ${to}` : L(`按安排帮你记好了，${at} – ${to}`, `Logged for you, ${at} – ${to}`) }[v.kind]);
  const b = noteEl.querySelector('button'); text(b, { start: L('先不换', 'Not yet'), end: L('再做一会儿', 'A bit longer'), past: L('撤销', 'Undo') }[v.kind]); b.hidden = st.rev !== v.rev;
  noteEl.style.width = T.w + 'px'; Object.assign(noteEl.style, { [g.side]: g.inset + 'px', [g.side === 'right' ? 'left' : 'right']: 'auto', [g.up ? 'bottom' : 'top']: g.pillV + 'px', [g.up ? 'top' : 'bottom']: 'auto' });
  noteH = noteEl.offsetHeight; document.body.classList.add('noting');
  if (first && !still.matches) grow();
  setOver(null); report(); noteTimer = setTimeout(unnotice, SHOW);
}
function unnotice() {
  clearTimeout(noteTimer); if (!note) return;
  note = null; hold = m.inside; setOver(null); // 鼠标还停在这里时，不要紧接着又弹出面板
  const end = () => { if (note) return; noteEl.hidden = true; document.body.classList.remove('noting'); report(); api.tell('noted'); };
  if (still.matches) end(); else { document.body.classList.add('closing'); grow(true).done(() => { document.body.classList.remove('closing'); end(); }); }
}
api.on('note', notice);

const stay = () => { grace = 900; }; // 点完面板留着，好接着点别的；手滑出去一下也不马上收，鼠标移开才收
function leave() { clearTimeout(timer); timer = setTimeout(() => { if (!adding) setOpen(false); }, grace); grace = 160; }
api.on('mouse', (v) => {
  m = v;
  if (press) return;
  if (note) { clearTimeout(noteTimer); setOver(v.inside && what(v.x, v.y) === 'skip' ? 'skip' : null); if (!v.inside) noteTimer = setTimeout(unnotice, 3000); return; } // 鼠标在上面就一直留着
  if (!v.inside) { hold = false; setOver(null); clearTimeout(timer); if (open && !adding) leave(); return; }
  if (open) { clearTimeout(timer); if (!hold) setOver(what(v.x, v.y)); return; }
  if (!hold) { clearTimeout(timer); timer = setTimeout(() => m.inside && !press && !hold && setOpen(true), 30); }
});

addEventListener('pointerdown', (e) => {
  if (e.button || e.target.tagName === 'INPUT') return;
  if (note) { const w = what(e.clientX, e.clientY), { rev } = note; if (w === 'skip') api.act('skip', rev); return unnotice(); }
  press = { x: e.screenX, y: e.screenY, drag: false, open };
  card.setPointerCapture(e.pointerId);
});
addEventListener('pointermove', (e) => {
  if (!press && !note && open && !hold && m.inside) setOver(what(e.clientX, e.clientY)); // 系统给了移动事件就直接用，不等主进程转告
  if (!press || press.drag || adding) return;
  if (Math.hypot(e.screenX - press.x, e.screenY - press.y) > 5) {
    press.drag = true; clearTimeout(timer);
    open = false; P.to = P.v = 0; P.d = 0; pickStyle(false); setOver(null); draw(); api.drag();
  }
});
const end = (e) => {
  const p = press; press = null;
  if (!p) return;
  if (p.drag) { hold = true; api.drop(); return; }
  if (e.type === 'pointercancel') return;
  if (!p.open) { setOpen(true); return; }
  const w = what(e.clientX, e.clientY);
  if (w == null) return;
  if (typeof w === 'string') return command(w);
  const id = rows[w].id; stay();
  if (st.gap) return api.act('answerGap', id);
  if (st.live.length > 1 || st.live[0].id !== id) api.act('switchTo', id);
};
addEventListener('pointerup', end);
addEventListener('pointercancel', end);
addEventListener('wheel', (e) => { if (open) { scroll = Math.max(0, Math.min(listFull() - listH(), scroll + e.deltaY)); draw(); if (!hold) setOver(what(e.clientX, e.clientY)); } }, { passive: true });
addEventListener('contextmenu', (e) => e.preventDefault());

let first = true;
api.on('layout', (v) => { g = v; if (note) Object.assign(noteEl.style, { [g.side]: g.inset + 'px', [g.side === 'right' ? 'left' : 'right']: 'auto', [g.up ? 'bottom' : 'top']: g.pillV + 'px', [g.up ? 'top' : 'bottom']: 'auto' }); if (st) { render(); size(); draw(); if (!v.dragging) report(); } });
api.on('away', (v) => document.body.classList.toggle('away', v)); // 日历在最前面又被小条压住时，小条先让开
api.on('state', (v) => {
  const n = rows.length; st = v; render(); if (note && st.rev !== note.rev) noteEl.querySelector('button').hidden = true; // 又改过别的，就不能只退这一步了
  if (first && g) { first = false; WID.v = WID.to; report(); }
  if (n !== rows.length) { size(); report(); }
  go();
});
(function beat() { setTimeout(() => { render(); beat(); }, 1000 - ((Date.now() - (st ? Store.since(st, st.live[0]) : 0)) % 1000) + 4); })(); // 对准整秒跳动
Promise.all(['14px Mono', '700 14px Mono', '24px Pixel', '20px Kai'].map((f) => document.fonts.load(f, '在0'))).then(() => render());
