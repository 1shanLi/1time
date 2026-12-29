// 中英文。每句话的两种写法放在一起：L('停下', 'Stop')，改一种时不会漏了另一种。
// 语言由 host.js 定：设置里选过就用选的，没选过跟着系统。HTML 里写死的字用 data-en、data-en-title、data-en-label
let lang = 'zh';
const L = (zh, en) => (lang === 'en' ? en : zh);
function setLang(v) {
  lang = Store.lang = v === 'en' ? 'en' : 'zh';
  document.documentElement.lang = L('zh-CN', 'en');
  for (const [key, get, set] of [
    ['en', (e) => e.textContent, (e, t) => { e.textContent = t; }],
    ['enTitle', (e) => e.title, (e, t) => { e.title = t; }],
    ['enLabel', (e) => e.getAttribute('aria-label'), (e, t) => e.setAttribute('aria-label', t)],
  ]) for (const e of document.querySelectorAll(`[data-${key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}]`)) { const zh = (e.dataset[key + 'Zh'] ??= get(e) || ''); set(e, L(zh, e.dataset[key])); }
}
