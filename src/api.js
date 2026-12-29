// 界面和外壳之间的桥。小条窗口里跑着 host.js，数据归它管；日历窗口的操作都转给它。
const { invoke } = window.__TAURI__.core, { listen, emit } = window.__TAURI__.event;
const local = {}, waits = new Map(), wired = []; let serial = 0; // wired：正在登记的监听，全部登记好之前发来的消息会丢
const api = {
  on: (ch, fn) => { (local[ch] ||= []).push(fn); if (ch === 'layout' || ch === 'mouse' || ch === 'away' || document.body?.dataset.win === 'main') wired.push(listen(ch, (e) => fn(e.payload))); },
  tell: (ch, v) => (local[ch] || []).forEach((f) => f(v)),
  act: (name, ...args) => new Promise((r) => { const n = Date.now() * 1000 + (serial++ % 1000); waits.set(n, r); emit('act', { n, name, args }); }),
  hit: (v) => invoke('bar_hit', { v }),
  focus: (on) => invoke('bar_focus', { on }),
  drag: () => invoke('bar_drag'),
  drop: () => invoke('bar_drop'),
};
if (document.body?.dataset.win === 'main') wired.push(listen('act-done', ({ payload: { n, r } }) => { waits.get(n)?.(r); waits.delete(n); }));
