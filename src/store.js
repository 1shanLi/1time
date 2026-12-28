// 记录逻辑。没有界面、没有文件读写，方便单独测试。
// 核心只有一条规则：时间线上任何一刻最多属于一件事。
// 所有修改（补记、拖动边缘、改成别的事、清除）都归结为 paint(从, 到, 哪件事)。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Store = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const MIN = 60e3;
  const IDLE = 'idle';
  const AWAY = 10 * MIN; // 超过这么久没有心跳，视为电脑合上或程序没开
  const SLIP = 3e3; // 点错又马上改：不到 3 秒的一段并入后一件事，其余一律按秒记下
  const TOUCH = 50; // 两段间隔小于这么久视为相接

  class Store {
    constructor(data, now, seed) {
      if (data && data.activities) {
        this.d = data;
      } else {
        const names = seed && seed.length ? seed : [];
        this.d = {
          version: 1,
          activities: names.map((name, i) => ({ id: 'a' + (i + 1), name })).concat({ id: IDLE, name: '空闲' }),
          sessions: [],
          current: { id: IDLE, s: now },
          gap: null,
          seen: now,
        };
      }
      this.undoStack = [];
      if (!this.d.sessions) this.d.sessions = [];
      for (const a of this.d.activities) if (a.color == null) a.color = a.id === IDLE ? 0 : this._freeColor();
      if (!this.d.activities.some((a) => a.id === IDLE)) this.d.activities.push({ id: IDLE, name: '空闲' });
      if (!this.d.current || !this.activity(this.d.current.id)) this.d.current = { id: IDLE, s: now };
    }

    // 八种颜色按固定顺序分配，不够用时挑用得最少的
    _freeColor() {
      const n = Array(9).fill(0);
      for (const a of this.d.activities) if (a.color && !a.archived) n[a.color]++;
      let best = 1;
      for (let i = 2; i <= 8; i++) if (n[i] < n[best]) best = i;
      return best;
    }

    activity(id) { return this.d.activities.find((a) => a.id === id); }

    snap() {
      this.undoStack.push(JSON.stringify([this.d.sessions, this.d.current, this.d.gap]));
      if (this.undoStack.length > 60) this.undoStack.shift();
    }
    undo() {
      const s = this.undoStack.pop();
      if (!s) return false;
      [this.d.sessions, this.d.current, this.d.gap] = JSON.parse(s);
      return true;
    }

    // 每半分钟调用一次，也在启动和唤醒时调用。返回 true 表示发现了一段离开。
    beat(now) {
      const d = this.d;
      const last = d.seen;
      d.seen = now;
      if (now - last < AWAY) return false;
      // 离开后的短暂唤醒（合盖时系统会自己醒几秒）不算回来过
      if (d.gap && d.current.s === d.gap.e && last - d.gap.e < AWAY) {
        this._paint(d.gap.e, last, null);
        d.gap = { s: d.gap.s, e: now };
        d.current = { id: d.current.id, s: now };
        return true;
      }
      if (d.current.id === IDLE) return false; // 本来就空闲，整段仍算空闲，不打扰
      if (last > d.current.s) this._insert({ id: d.current.id, s: d.current.s, e: last });
      d.current = { id: d.current.id, s: now };
      d.gap = { s: last, e: now };
      this._tidy();
      return true;
    }

    switchTo(id, now) {
      const d = this.d;
      if (!this.activity(id) || id === d.current.id) return false;
      this.snap();
      d.seen = Math.max(d.seen, now);
      const c = d.current;
      if (now - c.s < SLIP) {
        d.current = { id, s: c.s };
      } else {
        this._insert({ id: c.id, s: c.s, e: now });
        d.current = { id, s: now };
      }
      this._tidy();
      return true;
    }

    // 离开的那段时间在做什么
    answerGap(id) {
      const g = this.d.gap;
      if (!g) return false;
      this.snap();
      this._paint(g.s, g.e, id);
      this.d.gap = null;
      this._tidy();
      return true;
    }

    // 把 [s, e) 改成某件事；id 为 null 表示清空
    paint(s, e, id, now) {
      e = Math.min(e, now);
      if (!(e - s >= 1000)) return false;
      this.snap();
      this._paint(s, e, id, now);
      const g = this.d.gap;
      if (g && s < g.e && e > g.s) this.d.gap = null; // 已经在日历里补过，就不用再问
      this._tidy();
      return true;
    }

    // 整段改成另一件事
    reassign(s, id, now) {
      const c = this.d.current;
      if (c.s === s) {
        if (id === null) return this.paint(s, now, null, now);
        this.snap();
        c.id = id;
        this._tidy();
        return true;
      }
      const x = this.d.sessions.find((v) => v.s === s);
      return x ? this.paint(x.s, x.e, id, now) : false;
    }

    // 改一段的起止时间。往外伸会盖住相邻的；往里缩，相接的那件事会补上来
    retime(s, ns, ne, now) {
      const c = this.d.current, live = c.s === s;
      const x = live ? { id: c.id, s: c.s, e: now } : this.d.sessions.find((v) => v.s === s);
      if (!x) return false;
      if (live) ne = x.e;
      ne = Math.min(ne, now);
      if (!(ne - ns >= 1000) || (ns === x.s && ne === x.e)) return false;
      const prev = this.d.sessions.find((v) => Math.abs(v.e - x.s) < TOUCH);
      const next = live ? null : this.d.sessions.find((v) => Math.abs(v.s - x.e) < TOUCH) || (Math.abs(c.s - x.e) < TOUCH ? c : null);
      this.snap();
      if (live) {
        if (ns < x.s) { this._paint(ns, x.s, x.id); this.d.current.s = x.s; } else { this._paint(x.s, ns, prev ? prev.id : null); this.d.current.s = ns; }
      } else {
        if (ns < x.s) this._paint(ns, x.s, x.id); else if (ns > x.s) this._paint(x.s, Math.min(ns, x.e), prev ? prev.id : null);
        if (ne > x.e) this._paint(x.e, ne, x.id); else if (ne < x.e) this._paint(Math.max(ne, x.s), x.e, next ? next.id : null);
        this._paint(ns, ne, x.id);
      }
      this._tidy();
      return true;
    }

    _insert(x) {
      if (x.e - x.s < 1000) return;
      this.d.sessions.push(x);
    }

    _paint(s, e, id, now) {
      const d = this.d;
      const out = [];
      for (const v of d.sessions) {
        if (v.e <= s || v.s >= e) { out.push(v); continue; }
        if (v.s < s) out.push({ id: v.id, s: v.s, e: s });
        if (v.e > e) out.push({ id: v.id, s: e, e: v.e });
      }
      const c = d.current;
      if (c.s < e) {
        if (c.s < s) out.push({ id: c.id, s: c.s, e: s });
        d.current = { id: c.id, s: e };
      }
      if (id) out.push({ id, s, e });
      d.sessions = out;
    }

    _tidy() {
      const d = this.d;
      const out = [];
      d.sessions.sort((a, b) => a.s - b.s);
      for (const v of d.sessions) {
        const p = out[out.length - 1];
        if (p && p.id === v.id && v.s - p.e < TOUCH) p.e = v.e;
        else if (v.e - v.s >= 1000) out.push(v);
      }
      const p = out[out.length - 1];
      if (p && p.id === d.current.id && d.current.s - p.e < TOUCH) {
        d.current.s = p.s;
        out.pop();
      }
      d.sessions = out;
    }

    add(name) {
      name = (name || '').trim();
      if (!name) return null;
      let n = 1;
      while (this.activity('a' + n)) n++;
      const a = { id: 'a' + n, name, color: this._freeColor() };
      const live = this.d.activities;
      const i = live.findIndex((v) => v.id === IDLE);
      live.splice(i, 0, a);
      return a.id;
    }
    rename(id, name) {
      const a = this.activity(id);
      name = (name || '').trim();
      if (!a || !name) return false;
      a.name = name;
      return true;
    }
    recolor(id, c) {
      const a = this.activity(id);
      if (!a || id === IDLE || !(c >= 1 && c <= 8)) return false;
      a.color = c;
      return true;
    }
    // 从列表里拿掉，过去的记录保留
    archive(id, now) {
      const a = this.activity(id);
      if (!a || id === IDLE) return false;
      if (this.d.current.id === id) this.switchTo(IDLE, now);
      if (this.d.current.id === id) return false;
      a.archived = true;
      return true;
    }
    restore(id) {
      const a = this.activity(id);
      if (!a) return false;
      delete a.archived;
      return true;
    }
    reorder(ids) {
      const pos = new Map(ids.map((v, i) => [v, i]));
      const at = (a) => (a.id === IDLE ? 1e9 : pos.has(a.id) ? pos.get(a.id) : 1e8);
      this.d.activities.sort((a, b) => at(a) - at(b));
      return true;
    }
  }

  // —— 界面共用的小函数 ——
  const dayStart = (t) => { const x = new Date(t); x.setHours(0, 0, 0, 0); return +x; };
  const addDays = (t, n) => { const x = new Date(t); x.setDate(x.getDate() + n); return +x; };
  const weekStart = (t) => { const x = new Date(dayStart(t)); return addDays(+x, -((x.getDay() + 6) % 7)); };
  const all = (d, now) => d.sessions.concat({ id: d.current.id, s: d.current.s, e: Math.max(now, d.current.s), live: true });
  const totals = (d, from, to, now) => {
    const r = {};
    for (const v of all(d, now)) {
      const t = Math.min(v.e, to) - Math.max(v.s, from);
      if (t > 0) r[v.id] = (r[v.id] || 0) + t;
    }
    return r;
  };
  const p2 = (n) => String(n).padStart(2, '0');
  const dur = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 3600) + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60); };
  const clock = (t) => { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); };
  const monthStart = (t) => { const d = new Date(dayStart(t)); d.setDate(1); return +d; };
  const yearStart = (t) => { const d = new Date(dayStart(t)); d.setMonth(0, 1); return +d; };
  // 某个范围的起点，以及往前往后翻 n 个范围
  const rangeStart = (k, t) => (k === 'day' ? dayStart(t) : k === 'week' ? weekStart(t) : k === 'month' ? monthStart(t) : yearStart(t));
  const shift = (k, t, n) => { const d = new Date(t); if (k === 'day') d.setDate(d.getDate() + n); else if (k === 'week') d.setDate(d.getDate() + 7 * n); else if (k === 'month') d.setMonth(d.getMonth() + n); else d.setFullYear(d.getFullYear() + n); return +d; };

  // —— 统计 ——
  // 把记录裁到 [from, to) 里
  const slices = (d, from, to, now) => all(d, now).filter((v) => v.e > from && v.s < to && v.e > v.s)
    .map((v) => ({ id: v.id, s: Math.max(v.s, from), e: Math.min(v.e, to), live: v.live }));
  // 按时间格子累计，edges 是格子边界；返回每格 { 事: 毫秒 }
  const bucket = (list, edges) => {
    const out = edges.slice(1).map(() => ({}));
    for (const v of list) for (let i = 0; i < out.length; i++) {
      const t = Math.min(v.e, edges[i + 1]) - Math.max(v.s, edges[i]);
      if (t > 0) out[i][v.id] = (out[i][v.id] || 0) + t;
    }
    return out;
  };
  // 不分哪一天，按一天里的 24 个钟点累计
  const byHour = (list) => {
    const out = Array.from({ length: 24 }, () => ({}));
    for (const v of list) {
      let t = v.s;
      while (t < v.e) {
        const d = new Date(t), h = d.getHours(), z = Math.min(v.e, +d - (d.getMinutes() * 60 + d.getSeconds()) * 1000 - d.getMilliseconds() + 3600e3);
        out[h][v.id] = (out[h][v.id] || 0) + z - t;
        t = z;
      }
    }
    return out;
  };
  const byTask = (list) => {
    const r = {};
    for (const v of list) {
      const x = (r[v.id] ||= { id: v.id, ms: 0, n: 0, max: 0, maxAt: 0 }), t = v.e - v.s;
      x.ms += t; x.n++; if (t > x.max) { x.max = t; x.maxAt = v.s; }
    }
    return Object.values(r).sort((a, b) => b.ms - a.ms);
  };
  const LENGTHS = [[0, 5, '5 分钟内'], [5, 15, '5–15 分'], [15, 30, '15–30 分'], [30, 60, '30–60 分'], [60, 120, '1–2 小时'], [120, 1e9, '2 小时以上']];
  const byLength = (list) => LENGTHS.map(([a, b, name]) => ({ name, n: list.filter((v) => v.e - v.s >= a * MIN && v.e - v.s < b * MIN).length }));

  return Object.assign(Store, { IDLE, MIN, dayStart, addDays, weekStart, all, totals, dur, clock, rangeStart, shift, slices, bucket, byHour, byTask, byLength });
});
