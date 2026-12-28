(() => {
const { app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage, nativeTheme, powerMonitor, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const Store = require('./store.js');
const { THEMES, THEME_IDS } = require('./themes.js');

const MAC = process.platform === 'darwin';
const SHADOW = 36, SNAP = 40, MARGIN = 10;

if (process.env.ZAIZUO_DATA) app.setPath('userData', process.env.ZAIZUO_DATA);
app.setName('在做');
if (!app.requestSingleInstanceLock()) { app.quit(); return; }

// ———————————————— 数据：一个 JSON 文件，先写临时文件再替换，断电也不会写坏 ————————————————
const file = () => path.join(app.getPath('userData'), 'data.json');
const backup = () => path.join(app.getPath('userData'), 'data.backup.json');
const read = (f) => { try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); return d.activities && d.sessions ? d : null; } catch { return null; } };
let store, saveTimer, firstRun = false, ready = false;

function load() {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  let d = read(file());
  if (d) { try { fs.copyFileSync(file(), backup()); } catch {} }
  else {
    if (fs.existsSync(file())) fs.renameSync(file(), file() + '.damaged-' + Date.now());
    d = read(backup());
  }
  firstRun = !d;
  let seed = [];
  try { seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed.json'), 'utf8')); } catch {}
  store = new Store(d, Date.now(), seed);
  store.beat(Date.now());
  saveNow();
}
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  const tmp = file() + '.tmp';
  try { fs.writeFileSync(tmp, JSON.stringify(store.d, null, 1)); fs.renameSync(tmp, file()); }
  catch (e) { console.error('保存失败', e); }
}
const saveSoon = () => { if (!saveTimer) saveTimer = setTimeout(saveNow, 200); };
const theme = () => (THEMES[prefs().theme] ? prefs().theme : 'apple');
const prefs = () => (store.d.prefs ||= { side: 'right', dx: MARGIN, vside: 'bottom', dy: MARGIN });

// ———————————————— 角落小条 ————————————————
let bar, main, tray, quitting = false;
let geo = null; // 小条窗口当前的布局
let pill = { w: 160, h: 44, pw: 372, full: 600 }; // 收起时的宽度，由界面量好后告诉这里
let hit = null, open = false, inside = false, drag = null, poll = null, slide = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function workArea() {
  const p = prefs();
  const d = screen.getAllDisplays().find((v) => v.id === p.display) || screen.getPrimaryDisplay();
  return d.workArea;
}
function pillRect(wa) {
  const p = prefs(), w = pill.w;
  const x = p.side === 'right' ? wa.x + wa.width - p.dx - w : wa.x + p.dx;
  const y = p.vside === 'bottom' ? wa.y + wa.height - p.dy - pill.h : wa.y + p.dy;
  return { x: clamp(x, wa.x + MARGIN, wa.x + wa.width - w - MARGIN), y: clamp(y, wa.y + MARGIN, wa.y + wa.height - pill.h - MARGIN) };
}
// 窗口本身比看得见的部分大，展开时不用改窗口尺寸，动画才不会抖
function layout() {
  if (!bar || bar.isDestroyed() || drag) return;
  const wa = workArea(), p = prefs(), r = pillRect(wa), up = p.vside === 'bottom';
  const max = Math.floor(up ? r.y + pill.h - wa.y - MARGIN : wa.y + wa.height - MARGIN - r.y);
  const full = Math.min(pill.full, max);
  const top = Math.max(wa.y, up ? r.y + pill.h - full - SHADOW : r.y - SHADOW);
  const bottom = up ? r.y + pill.h + SHADOW : r.y + full + SHADOW;
  const left = p.side === 'right' ? r.x + pill.w - pill.pw - SHADOW : r.x - SHADOW, right = left + pill.pw + SHADOW * 2;
  const b = { x: Math.round(left), y: Math.round(top), width: Math.round(right - left), height: Math.round(bottom - top) };
  geo = { b, w: b.width, h: b.height, side: p.side, up, inset: SHADOW, pillV: Math.round(up ? bottom - r.y - pill.h : r.y - top), max, width: pill.pw };
  bar.setBounds(b);
  bar.webContents.send('layout', geo);
}

function createBar() {
  bar = new BrowserWindow({
    width: pill.pw, height: 200, show: false, frame: false, transparent: true, resizable: false, movable: false,
    minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false,
    focusable: process.platform === 'linux', /* Linux 上不能中途切换，只用来测试 */ acceptFirstMouse: true, alwaysOnTop: true, title: '在做', roundedCorners: false,
    ...(MAC ? { type: 'panel' } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  bar.setAlwaysOnTop(true, MAC ? 'floating' : 'screen-saver');
  if (MAC) bar.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  bar.setIgnoreMouseEvents(true);
  bar.loadFile(path.join(__dirname, 'bar.html'));
  bar.webContents.on('did-finish-load', () => { layout(); push(); });
  bar.on('closed', () => { bar = null; });
}

// 鼠标位置由这里读取，不依赖系统给后台窗口发悬停事件（Mac 和 Windows 在这点上行为不同）
function watchMouse() {
  clearTimeout(poll);
  let next = 50;
  if (bar && !bar.isDestroyed() && bar.isVisible()) {
    const c = screen.getCursorScreenPoint();
    if (drag) {
      next = 8;
      bar.setBounds({ x: Math.round(c.x - drag.x), y: Math.round(c.y - drag.y), width: drag.w, height: drag.h }); // 每次都带上宽高，避免 Windows 125% 缩放下窗口越拖越大
    } else if (hit && geo && !slide) {
      const m = open ? 6 : 0;
      const x = c.x - geo.b.x, y = c.y - geo.b.y;
      const now = x >= hit.x - m && x < hit.x + hit.w + m && y >= hit.y - m && y < hit.y + hit.h + m;
      if (now !== inside) { inside = now; bar.setIgnoreMouseEvents(!inside); bar.webContents.send('mouse', { inside, x, y }); }
      else if (inside && open) bar.webContents.send('mouse', { inside, x, y });
      if (inside || open || (x > hit.x - 260 && x < hit.x + hit.w + 260 && y > hit.y - 260 && y < hit.y + hit.h + 260)) next = 16; // 靠近时读得更勤，平时省电
    }
  }
  poll = setTimeout(watchMouse, next);
}

ipcMain.on('bar:hit', (_, r) => {
  hit = r.rect; open = r.open;
  const next = { w: r.pill, h: r.pillH, pw: r.panel, full: r.full };
  if (Object.keys(next).some((k) => Math.abs(next[k] - pill[k]) > 0.5)) { pill = next; if (!drag) layout(); }
});
// 只有在面板里打字时才拿走焦点，写完就还回去
ipcMain.on('bar:focus', (_, on) => {
  if (!bar) return;
  bar.setFocusable(!!on); bar.setSkipTaskbar(true);
  if (on) { bar.setIgnoreMouseEvents(false); bar.focus(); } else { bar.blur(); }
  bar.setAlwaysOnTop(true, MAC ? 'floating' : 'screen-saver');
});
ipcMain.on('bar:drag', () => {
  if (!geo || drag) return;
  const c = screen.getCursorScreenPoint();
  const wa = workArea(), r = pillRect(wa);
  const w = Math.ceil(pill.w) + SHADOW * 2;
  // 拖动时窗口缩到只有小条那么大，小条跟着手走
  const ox = clamp(c.x - r.x, 12, pill.w - 12), oy = clamp(c.y - r.y, 6, pill.h - 6);
  drag = { x: ox + SHADOW, y: oy + SHADOW, w, h: pill.h + SHADOW * 2 };
  bar.setBounds({ x: Math.round(c.x - drag.x), y: Math.round(c.y - drag.y), width: w, height: pill.h + SHADOW * 2 });
  bar.webContents.send('layout', { ...geo, w, h: pill.h + SHADOW * 2, inset: SHADOW, pillV: SHADOW, dragging: true });
});
ipcMain.on('bar:drop', () => {
  if (!drag) return;
  const b = bar.getBounds(), size = { w: drag.w, h: drag.h };
  const x = b.x + SHADOW, y = b.y + SHADOW;
  drag = null;
  const d = screen.getDisplayNearestPoint({ x: Math.round(x + pill.w / 2), y: Math.round(y + pill.h / 2) });
  const wa = d.workArea, p = prefs();
  const L = x - wa.x, R = wa.x + wa.width - x - pill.w, T = y - wa.y, B = wa.y + wa.height - y - pill.h;
  p.display = d.id;
  p.side = R <= L ? 'right' : 'left'; p.dx = Math.max(0, Math.min(L, R)); if (p.dx < SNAP) p.dx = MARGIN;
  p.vside = B <= T ? 'bottom' : 'top'; p.dy = Math.max(0, Math.min(T, B)); if (p.dy < SNAP) p.dy = MARGIN;
  saveSoon();
  // 靠近边缘时滑过去贴住
  const to = pillRect(wa), t0 = Date.now();
  slide = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / 130), e = 1 - Math.pow(1 - k, 3);
    if (!bar) return clearInterval(slide);
    bar.setBounds({ x: Math.round(b.x + (to.x - x) * e), y: Math.round(b.y + (to.y - y) * e), width: size.w, height: size.h });
    if (k === 1) { clearInterval(slide); slide = null; inside = true; layout(); } // 鼠标是否还在上面，交给下一次读取判断，界面才会收到“已离开”
  }, 8);
});

// ———————————————— 日历窗口 ————————————————
let wantView = null;
function showMain(view) {
  view = ['cal', 'stats', 'add'].includes(view) ? view : null;
  if (main && !main.isDestroyed()) { if (main.isMinimized()) main.restore(); main.show(); main.focus(); if (MAC) app.focus({ steal: true }); if (view) main.webContents.send('view', view); return; }
  wantView = view;
  const p = prefs();
  main = new BrowserWindow({
    width: 1240, height: 820, minWidth: 900, minHeight: 520, ...(p.win || {}), show: false, title: '在做',
    backgroundColor: { code: '#171a23', pixel: '#241b3f', paper: '#fbfdfa' }[theme()] || (nativeTheme.shouldUseDarkColors ? '#24262b' : '#ffffff'),
    autoHideMenuBar: true, icon: MAC ? undefined : path.join(__dirname, 'assets/icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  const wb = main.getBounds();
  const visible = screen.getAllDisplays().some(({ workArea: a }) => wb.x < a.x + a.width - 80 && wb.x + wb.width > a.x + 80 && wb.y >= a.y - 10 && wb.y < a.y + a.height - 80);
  if (!visible) main.center();
  main.loadFile(path.join(__dirname, 'main.html'));
  main.webContents.on('did-finish-load', () => { push(); if (wantView) main.webContents.send('view', wantView); });
  main.once('ready-to-show', () => { if (MAC) app.dock.show(); main.show(); if (MAC) app.focus({ steal: true }); });
  main.on('close', () => { p.win = main.getNormalBounds(); saveSoon(); });
  main.on('closed', () => { main = null; if (MAC && !quitting) app.dock.hide(); });
}
ipcMain.on('main:open', (_, v) => showMain(v));

// ———————————————— 操作 ————————————————
function push() {
  for (const w of [bar, main]) if (w && !w.isDestroyed()) w.webContents.send('state', { activities: store.d.activities, sessions: store.d.sessions, current: store.d.current, gap: store.d.gap, theme: theme() });
}
const ACTIONS = {
  switchTo: (now, id) => store.switchTo(id, now),
  answerGap: (now, id) => store.answerGap(id),
  paint: (now, s, e, id) => store.paint(s, e, id, now),
  reassign: (now, s, id) => store.reassign(s, id, now),
  retime: (now, s, a, b) => store.retime(s, a, b, now),
  recolor: (now, id, c) => store.recolor(id, c),
  add: (now, name) => store.add(name),
  rename: (now, id, name) => store.rename(id, name),
  archive: (now, id) => store.archive(id, now),
  restore: (now, id) => store.restore(id),
  reorder: (now, ids) => store.reorder(ids),
  undo: () => store.undo(),
  theme: (now, t) => { if (!THEMES[t]) return false; prefs().theme = t; return true; },
};
ipcMain.handle('act', (_, name, args) => {
  if (!Object.hasOwn(ACTIONS, name)) return false;
  const now = Date.now();
  store.beat(now);
  const r = ACTIONS[name](now, ...args);
  push(); saveSoon(); updateTray();
  return r;
});
function tick() {
  const away = store.beat(Date.now());
  if (away) { push(); updateTray(); }
  saveNow();
}

// ———————————————— 托盘 / 菜单栏 ————————————————
function updateTray() {
  if (!tray) return;
  tray.setToolTip('在做：' + store.activity(store.d.current.id).name);
}
function trayMenu() {
  const login = app.getLoginItemSettings().openAtLogin;
  return Menu.buildFromTemplate([
    { label: '打开日历', click: () => showMain('cal') },
    { label: '打开统计', click: () => showMain('stats') },
    { type: 'separator' },
    { label: '显示小条', type: 'checkbox', checked: bar.isVisible(), click: () => { const v = !bar.isVisible(); prefs().hidden = !v; v ? bar.showInactive() : bar.hide(); saveSoon(); } },
    { label: '风格', submenu: THEME_IDS.map((id) => ({ label: THEMES[id].name, type: 'radio', checked: theme() === id, click: () => { prefs().theme = id; push(); saveSoon(); } })) },
    { label: '小条回到右下角', click: () => { Object.assign(prefs(), { side: 'right', dx: MARGIN, vside: 'bottom', dy: MARGIN, display: undefined }); saveSoon(); layout(); } },
    { label: '开机自动打开', type: 'checkbox', checked: login, click: () => app.setLoginItemSettings({ openAtLogin: !login }) },
    { label: '打开数据文件夹', click: () => shell.openPath(app.getPath('userData')) },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() },
  ]);
}
function createTray() {
  let img;
  if (MAC) {
    img = nativeImage.createFromPath(path.join(__dirname, 'assets/trayTemplate.png'));
    img.setTemplateImage(true);
  } else img = nativeImage.createFromPath(path.join(__dirname, 'assets/tray.png'));
  try { tray = new Tray(img); } catch (e) { return; }
  if (MAC) tray.on('click', () => tray.popUpContextMenu(trayMenu()));
  else { tray.on('click', () => showMain()); tray.on('right-click', () => tray.popUpContextMenu(trayMenu())); }
  updateTray();
}

app.whenReady().then(() => {
  if (MAC) app.dock.hide();
  load();
  Menu.setApplicationMenu(MAC ? Menu.buildFromTemplate([
    { label: '在做', submenu: [{ role: 'hide', label: '隐藏' }, { type: 'separator' }, { role: 'quit', label: '退出在做' }] },
    { label: '编辑', submenu: [{ role: 'cut', label: '剪切' }, { role: 'copy', label: '拷贝' }, { role: 'paste', label: '粘贴' }, { role: 'selectAll', label: '全选' }] },
    { label: '窗口', submenu: [{ role: 'minimize', label: '最小化' }, { role: 'close', label: '关闭' }] },
  ]) : null);
  createBar();
  createTray();
  if (!prefs().hidden) bar.once('ready-to-show', () => bar.showInactive());
  watchMouse();
  setInterval(tick, 30e3);
  powerMonitor.on('resume', tick);
  powerMonitor.on('suspend', tick);
  powerMonitor.on('shutdown', saveNow);
  for (const ev of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(ev, () => setTimeout(layout, 100));
  setTimeout(() => { ready = true; }, 2000);
  if (firstRun || process.env.ZAIZUO_OPEN) showMain();
});
app.on('second-instance', () => showMain());
app.on('activate', () => { if (ready) showMain(); }); // Mac 启动时也会触发一次，那次不算
app.on('window-all-closed', () => {});
app.on('before-quit', () => { quitting = true; if (store) { store.beat(Date.now()); saveNow(); } });
})();
