// 数据的唯一主人：读档、存档、执行操作、把最新状态发给两个窗口。跟着小条窗口一直开着。
let store, saveTimer = 0, saving = Promise.resolve(), wantView = null, mainReady = false;
const BG = { code: [23, 26, 35], pixel: [36, 27, 63], paper: [251, 253, 250] };
const TONE = { code: 'dark', pixel: 'dark', paper: 'light', apple: 'auto' }; // 标题栏的深浅
const prefs = () => (store.d.prefs ||= { side: 'right', dx: 10, vside: 'bottom', dy: 10 });
const themeNow = () => (THEMES[prefs().theme] ? prefs().theme : 'apple');
const place = () => { const p = prefs(); return { side: p.side || 'right', dx: p.dx ?? 10, vside: p.vside || 'bottom', dy: p.dy ?? 10, display: p.display ?? null }; };

function saveNow() { clearTimeout(saveTimer); saveTimer = 0; const text = JSON.stringify(store.d, null, 1); return (saving = saving.then(() => invoke('save', { text })).catch((e) => console.error('保存失败', e))); }
const saveSoon = () => { if (!saveTimer) saveTimer = setTimeout(saveNow, 150); };
// 语言：选过就用选的，没选过跟着系统。“空闲”这个名字存在记录里，一起换过来
let sysLang = 'zh';
function applyLang() {
  const pick = ['zh', 'en'].includes(prefs().lang) ? prefs().lang : 'auto';
  setLang(pick === 'auto' ? sysLang : pick); const idle = store.d.activities.find((a) => a.id === Store.IDLE); if (['空闲', 'Idle'].includes(idle.name)) idle.name = L('空闲', 'Idle'); // 自己改过名的不动
  document.getElementById('picks')?.replaceChildren(); // 风格名下次打开时按新语言重建
  return invoke('set_lang', { lang, pick });
}
const snapshot = () => ({ lang, activities: store.d.activities, sessions: store.d.sessions, live: store.d.live, plans: store.d.plans, gap: store.d.gap, theme: themeNow(), rev: store.rev });
function push() {
  const s = snapshot(); api.tell('state', s); if (mainReady) emit('state', s);
  invoke('tray_sync', { name: Store.title(store.d), theme: themeNow(), shown: !prefs().hidden });
}
const ACTIONS = {
  switchTo: (now, id) => store.switchTo(id, now),
  toggle: (now, id) => store.toggle(id, now),
  answerGap: (now, id) => store.answerGap(id, now),
  paint: (now, s, e, id) => store.paint(s, e, id, now),
  erase: (now, id, s) => store.erase(id, s, now),
  reassign: (now, id, s, to, keep) => store.reassign(id, s, to, now, keep),
  retime: (now, id, s, a, b) => store.retime(id, s, a, b, now),
  recolor: (now, id, c) => store.recolor(id, c),
  add: (now, name) => store.add(name),
  rename: (now, id, name) => store.rename(id, name),
  archive: (now, id) => store.archive(id, now),
  restore: (now, id) => store.restore(id, now),
  reorder: (now, ids) => store.reorder(ids),
  plan: (now, s, e, id) => store.plan(s, e, id, now),
  replan: (now, id, s, to, a, b) => store.replan(id, s, to, a, b, now),
  unplan: (now, id, s) => store.unplan(id, s),
  until: (now, id, t) => store.until(id, t, now),
  undo: (now) => store.undo(now),
  skip: (now, rev) => store.rev === rev && store.undo(now), // 提醒里的“先不换”：之后又改过别的，就不能再退
  theme: (now, t) => { if (!THEMES[t]) return false; prefs().theme = t; invoke('main_tone', { title: TONE[t] }); return true; },
};
function run(name, args) {
  if (!Object.hasOwn(ACTIONS, name)) return false;
  const now = Date.now(); store.beat(now);
  const r = ACTIONS[name](now, ...args);
  push(); saveSoon(); arm(); return r;
}
function tick() { if (store.beat(Date.now())) push(); saveNow(); arm(); }

// —— 安排：对准下一个时间点醒来；每半分钟的 tick 兜底，电脑睡过去也不会漏 ——
let alarm = 0, live = false; // live：小条已经露面，可以提醒了
function arm() {
  clearTimeout(alarm); const t = store.next();
  if (t) alarm = setTimeout(tick, Math.max(0, Math.min(t - Date.now() + 5, 6e5)));
  if (store.note && live) { const n = store.note; store.note = null; remind({ ...n, name: n.ids.map((id) => store.activity(id).name).join(' + '), color: store.activity(n.ids[0]).color }); }
}
function remind(n) {
  if (mainReady && document.body.classList.contains('away')) return emit('note', n); // 日历正挡着小条，就在日历里说
  if (prefs().hidden) invoke('bar_show', { on: true }); // 平时藏着的，提醒时出来一下
  api.tell('note', n);
}
api.on('noted', () => { if (prefs().hidden) invoke('bar_show', { on: false }); });

async function openMain(view) {
  view = ['cal', 'add'].includes(view) ? view : null;
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const made = await invoke('open_main', { bounds: prefs().win || null, title: TONE[themeNow()], lang, bg: BG[themeNow()] || (dark ? [36, 38, 43] : [255, 255, 255]) });
  if (made) { wantView = view; setTimeout(() => invoke('show_main'), 10e3); } // 正常由日历画好第一屏后自己露面；10 秒还没好，也先露面，写着“正在打开…”，好过点了没反应
  else if (view) emit('view', view);
}
api.act = async (name, ...args) => run(name, args);
api.openMain = openMain;
const MENU = {
  cal: () => openMain('cal'), open: () => openMain(),
  show: () => { prefs().hidden = !prefs().hidden; invoke('bar_show', { on: !prefs().hidden }); push(); saveSoon(); },
  ...Object.fromEntries(['auto', 'zh', 'en'].map((v) => ['lang:' + v, async () => { prefs().lang = v; await applyLang(); push(); saveSoon(); }])),
  home: () => { Object.assign(prefs(), { side: 'right', dx: 10, vside: 'bottom', dy: 10 }); delete prefs().display; invoke('bar_place', { place: place() }); saveSoon(); },
  quit: async () => { store.beat(Date.now()); await saveNow(); invoke('quit'); },
};

(async () => {
  const text = await invoke('load'); sysLang = await invoke('sys_lang');
  store = new Store(text ? JSON.parse(text) : null, Date.now(), []); store.beat(Date.now());
  prefs().lang ||= text ? 'zh' : 'auto'; // 0.6.0 之前只有中文：用过的人保持中文，新装的才跟着系统
  await applyLang();
  await Promise.all([
    listen('act', ({ payload: { n, name, args } }) => emit('act-done', { n, r: run(name, args) })),
    listen('tick', tick),
    listen('menu', ({ payload }) => (payload.startsWith('theme:') ? run('theme', [payload.slice(6)]) : MENU[payload]?.())),
    listen('place', ({ payload }) => { Object.assign(prefs(), payload); saveSoon(); }),
    listen('main-bounds', ({ payload }) => { prefs().win = payload; mainReady = false; saveSoon(); }),
    listen('main-ready', async () => { mainReady = true; await emit('state', snapshot()); if (wantView) emit('view', wantView); wantView = null; }),
  ]);
  await invoke('bar_place', { place: place() });
  push(); saveNow();
  if (!prefs().hidden) setTimeout(() => invoke('bar_show', { on: true }), 120); // 等第一帧画好再露面
  setTimeout(() => { live = true; arm(); }, 1200);
  if (!text || (await invoke('open_at_start'))) openMain();
})();
