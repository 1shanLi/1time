// 记录逻辑。没有界面、没有文件读写，方便单独测试。
// 几条规则：
// 1. 不同的事可以同时做，各记各的；同一件事自己不会重叠，重叠或相接就并成一段。
// 2. “空闲”就是什么都没在做，只填别的事没占的地方，永远不会盖掉记录。
// 3. live 是正在做的几件（按开始先后），至少有一项；什么都没做时只有空闲。
// 4. plans 是还没到时间的安排，不算记录。到点由 beat 换过去，开始后 live 里带着 till，到 till 就停下。
// 每个操作只管增减，最后统一由 _tidy 整理成符合上面规则的样子。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Store = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const MIN = 60e3;
  const IDLE = 'idle';
  const AWAY = 10 * MIN; // 超过这么久没有心跳，视为电脑合上或程序没开
  const SLIP = 3e3; // 点错又马上改：不到 3 秒的一段不留，其余一律按秒记下
  const L = (zh, en) => (Store.lang === 'en' ? en : zh); // 语言由 i18n.js 设
  const TOUCH = 50; // 两段间隔小于这么久视为相接

  // 把一组记录并成互不重叠的时间段 [从, 到]，空闲不算
  const union = (list) => {
    const out = [];
    for (const v of list.filter((x) => x.id !== IDLE && x.e > x.s).sort((x, y) => x.s - y.s)) {
      const p = out[out.length - 1];
      if (p && v.s <= p[1]) p[1] = Math.max(p[1], v.e); else out.push([v.s, v.e]);
    }
    return out;
  };

  // 同一件事的几段：重叠或相接的并起来
  const merge = (list) => {
    const out = [];
    for (const v of list.filter((x) => x.e > x.s).sort((x, y) => x.s - y.s)) {
      const p = out[out.length - 1];
      if (p && v.s - p.e < TOUCH) p.e = Math.max(p.e, v.e); else out.push({ id: v.id, s: v.s, e: v.e });
    }
    return out;
  };

  // [s, e) 里没被占着的几截
  const free = (list, s, e) => {
    const out = []; let t = s;
    for (const [a, z] of union(list)) { if (z <= t) continue; if (a >= e) break; if (a > t) out.push([t, a]); t = z; }
    if (t < e) out.push([t, e]);
    return out;
  };

  class Store {
    constructor(data, now, seed) {
      if (data && data.activities) {
        this.d = data;
      } else {
        const names = seed && seed.length ? seed : [];
        this.d = {
          version: 2,
          activities: names.map((name, i) => ({ id: 'a' + (i + 1), name })).concat({ id: IDLE, name: '空闲' }),
          sessions: [],
          live: [{ id: IDLE, s: now }],
          gap: null,
          seen: now,
        };
      }
      this.undoStack = []; this.rev = 0; this.aways = []; // rev：记录改过几次；aways：哪些时候没有心跳 [从, 到]，撤销时要用
      if (!this.d.sessions) this.d.sessions = [];
      this.d.plans = (this.d.plans || []).filter((p) => p.e > p.s && this.activity(p.id)); this.note = null; // note：到点做了什么，由 host 拿去提醒
      for (const a of this.d.activities) if (a.color == null) a.color = a.id === IDLE ? 0 : this._freeColor();
      if (!this.d.activities.some((a) => a.id === IDLE)) this.d.activities.push({ id: IDLE, name: '空闲' });
      if (!this.d.live) { this.d.live = this.d.current ? [this.d.current] : []; delete this.d.current; } // 旧版同一时间只有一件
      this.d.version = 2;
      this.d.live = this.d.live.filter((v) => this.activity(v.id));
      this._tidy(now);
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
      this.rev++;
      const plans = this.d.plans.concat(this.d.activities.flatMap((a) => a.plans || [])); // 收起来的安排也记着
      this.undoStack.push([JSON.stringify([this.d.sessions, this.d.live, this.d.gap, plans]), this.aways.length]);
      if (this.undoStack.length > 60) this.undoStack.shift();
    }
    undo(now = this.d.seen) {
      const s = this.undoStack.pop();
      if (!s) return false;
      this.rev++;
      [this.d.sessions, this.d.live, this.d.gap, this.d.plans] = JSON.parse(s[0]);
      for (const [a, z] of this.aways.slice(s[1])) this._leave(a, z);
      // 退回去以后，已经过了点的不能马上又触发一遍
      this.d.plans = this.d.plans.filter((p) => p.s > now);
      this._shelve();
      for (const c of this.d.live) if (c.till <= now) delete c.till;
      return true;
    }

    // 撤销只退回操作，退不回离开过这件事：那之后离开的几段，照样重走一遍，不能算成一直在做
    _leave(last, now) {
      const { sessions, live, gap } = this.d, t = new Store({ activities: this.d.activities, sessions, live, gap, seen: last }, last);
      t.beat(now);
      [this.d.sessions, this.d.live, this.d.gap] = [t.d.sessions, t.d.live, t.d.gap];
    }
    // 从列表拿掉的事，安排跟着收在它自己身上，到点不触发，放回来时再拿出来
    _shelve() {
      for (const a of this.d.activities) { delete a.plans; const l = a.archived ? this.d.plans.filter((p) => p.id === a.id) : []; if (l.length) a.plans = l; }
      this.d.plans = this.d.plans.filter((p) => !this.activity(p.id).archived);
    }

    doing(id) { return this.d.live.some((v) => v.id === id); }

    // 每半分钟调用一次，也在启动、唤醒和安排到点时调用。返回 true 表示有变化：发现了一段离开，或者有安排到点。
    beat(now) {
      const d = this.d, last = d.seen, away = now - last >= AWAY && !this.doing(IDLE); // 本来就空闲，整段仍算空闲，不打扰
      const due = d.plans.filter((p) => p.s <= now), held = d.live.filter((c) => c.till > last), ends = d.live.some((c) => c.till <= now);
      let from = last;
      d.seen = now;
      if (now - last >= AWAY) this.aways.push([last, now]); // 空闲时离开也记着：撤销后可能就不是空闲了
      if (!away && !due.length && !ends) return false;
      d.plans = d.plans.filter((p) => p.s > now);
      if (away) {
        // 离开后的短暂唤醒（合盖时系统会自己醒几秒）不算回来过
        if (d.gap && last - d.gap.e < AWAY && d.live.every((c) => c.s === d.gap.e)) { from = d.gap.s; d.gap.e = now; }
        else {
          for (const c of d.live) this._end(c, last);
          d.gap = { s: last, e: now };
        }
        d.live = d.live.map((c) => ({ id: c.id, s: now }));
        this._tidy(now);
        if (!due.length && !held.length) return true;
      }
      if (due.length || ends) this.snap(); // 撤销就退回到“没有这个安排”的样子
      // 离开时有安排的，按安排记；只问剩下没着落的那几截
      if (away) { d.live = held.length ? held : [{ id: IDLE, s: last }]; d.gap = null; }
      this._run(due.sort((a, b) => a.s - b.s), now);
      if (away) {
        const rest = free(all(d, now), from, now).filter(([s, e]) => e - s >= AWAY);
        if (rest.length) d.gap = { s: rest[0][0], e: rest[rest.length - 1][1] };
      }
      this._tidy(now);
      return true;
    }

    // 从早到晚，把到了点的安排一个个走完
    _run(due, now) {
      const d = this.d, was = d.live.map((c) => c.id), began = [], over = [];
      for (;;) {
        const t = Math.min(...d.live.map((c) => c.till ?? Infinity), due.length ? due[0].s : Infinity);
        if (t > now) break;
        const go = []; while (due.length && due[0].s <= t) go.push(due.shift());
        // 到点换过去，手动开始的都停下；也是排好、还没到结束时间的留着，因为安排重叠就是要同时做
        const next = go.map((p) => { const c = d.live.find((v) => v.id === p.id); return { id: p.id, s: c ? c.s : t, till: Math.max(p.e, (c && c.till) || 0) }; });
        const keep = d.live.filter((c) => !next.some((v) => v.id === c.id) && !(c.till <= t) && (!go.length || c.till > t));
        for (const c of d.live) if (!keep.includes(c) && !next.some((v) => v.id === c.id)) { this._end(c, t); if (c.till <= t) over.push({ id: c.id, t }); }
        d.live = keep.concat(next); if (!d.live.length) d.live = [{ id: IDLE, s: t }];
        began.push(...go);
      }
      const ids = (l) => [...new Set(l.map((v) => v.id))], on = began.filter((p) => d.live.some((c) => c.id === p.id && c.till > now)), top = on.length && on[on.length - 1].s;
      if (on.length) { const l = on.filter((p) => p.s === top); if (was.length > 1 || was[0] !== l[0].id || l.length > 1) this.note = { kind: 'start', ids: ids(l), t: top, till: l.length > 1 ? null : l[0].e }; } // 本来就只在做这件，不用提醒
      else if (began.length) this.note = { kind: 'past', ids: ids(began), t: began[0].s, till: Math.max(...began.map((p) => p.e)) };
      else if (over.length) { const t = over[over.length - 1].t; this.note = { kind: 'end', ids: ids(over.filter((v) => v.t === t)), t }; }
      if (this.note) this.note.rev = this.rev;
    }
    // 下一次要动的时间
    next() { const t = Math.min(...this.d.plans.map((p) => p.s), ...this.d.live.map((c) => c.till ?? Infinity)); return t < Infinity ? t : null; }

    // 安排以后的一段。同一件事的几段安排相接就并起来；不同的事重叠就是到时候同时做
    plan(s, e, id, now) {
      s = Math.max(s, now);
      if (!(e - s >= MIN) || !this.activity(id) || id === IDLE) return false;
      this.snap(); this._plans({ id, s, e });
      return true;
    }
    // 改安排：换时间，或者换成另一件事
    replan(id, s, to, ns, ne, now) {
      const p = this.d.plans.find((v) => v.id === id && v.s === s);
      ns = Math.max(ns, now);
      if (!p || !this.activity(to) || to === IDLE || !(ne - ns >= MIN) || (to === id && ns === s && ne === p.e)) return false;
      this.snap(); this.d.plans = this.d.plans.filter((v) => v !== p); this._plans({ id: to, s: ns, e: ne });
      return true;
    }
    unplan(id, s) {
      const p = this.d.plans.find((v) => v.id === id && v.s === s);
      if (!p) return false;
      this.snap(); this.d.plans = this.d.plans.filter((v) => v !== p);
      return true;
    }
    _plans(p) { const d = this.d; d.plans = d.plans.filter((v) => v.id !== p.id).concat(merge(d.plans.filter((v) => v.id === p.id).concat(p))).sort((a, b) => a.s - b.s || a.e - b.e); }
    // 正在做的这件到几点停；t 为空就是不自动停
    until(id, t, now) {
      const c = this.d.live.find((v) => v.id === id);
      if (!c || id === IDLE || (t != null && !(t - now >= 1000)) || (c.till ?? null) === t) return false;
      this.snap(); if (t == null) delete c.till; else c.till = t;
      return true;
    }

    // 只做这一件，其余的都停下
    switchTo(id, now) {
      const d = this.d;
      if (!this.activity(id) || (d.live.length === 1 && d.live[0].id === id)) return false;
      this.snap();
      d.seen = Math.max(d.seen, now);
      const slip = d.live.filter((c) => now - c.s < SLIP), t = Math.min(now, ...slip.map((c) => c.s)), keep = d.live.find((c) => c.id === id);
      for (const c of d.live) if (c !== keep && !slip.includes(c)) this._end(c, t);
      d.live = [keep && !slip.includes(keep) ? keep : { id, s: t }];
      this._tidy(now);
      return true;
    }

    // 同时做：没在做就加进来，正在做就停下，都不影响别的
    toggle(id, now) {
      const d = this.d, c = d.live.find((v) => v.id === id);
      if (!this.activity(id) || id === IDLE) return false;
      this.snap();
      d.seen = Math.max(d.seen, now);
      if (c) {
        d.live = d.live.filter((v) => v !== c);
        if (now - c.s >= SLIP) this._end(c, now); else if (!d.live.length) d.live = [{ id: IDLE, s: c.s }];
      } else {
        const rest = d.live.find((v) => v.id === IDLE), back = d.sessions.find((v) => v.id === id && now - v.e < SLIP);
        const s = back ? back.e : rest && now - rest.s < SLIP ? rest.s : now; // 刚停下又点回来，接着原来的算
        if (rest) this._end(rest, s);
        d.live = d.live.filter((v) => v !== rest).concat({ id, s });
      }
      this._tidy(now);
      return true;
    }

    // 离开的那段时间在做什么
    answerGap(id, now) {
      const g = this.d.gap;
      if (!g || !this.activity(id)) return false;
      this.snap();
      for (const [s, e] of free(all(this.d, now), g.s, g.e)) this.d.sessions.push({ id, s, e }); // 离开时按安排记下的不动
      this.d.gap = null;
      this._tidy(now);
      return true;
    }

    // 补记一段。跟别的事重叠就是同时做，不会盖掉它们
    paint(s, e, id, now) {
      e = Math.min(e, now);
      if (!(e - s >= 1000) || !this.activity(id)) return false;
      this.snap();
      this.d.sessions.push({ id, s, e });
      const g = this.d.gap;
      if (g && s < g.e && e > g.s) this.d.gap = null; // 已经在日历里补过，就不用再问
      this._tidy(now);
      return true;
    }

    // 找到从 s 开始的那一块。日历上中间只断了不到一分钟的画成一块（见 runs），改的时候也当成一块
    _find(id, s) {
      const d = this.d, mine = d.sessions.concat(d.live).filter((v) => v.id === id && v.s >= s).sort((a, b) => a.s - b.s);
      if (!mine.length || mine[0].s !== s) return null;
      let n = 1;
      if (id !== IDLE) while (n < mine.length && mine[n - 1].e != null && mine[n].s - mine[n - 1].e < MIN) n++;
      const part = mine.slice(0, n), x = part[n - 1];
      return { x, live: d.live.includes(x), s, fuse: () => { if (n > 1) { d.sessions = d.sessions.filter((v) => v === x || !part.includes(v)); x.s = s; } } };
    }

    // 清除一段；正在做的那件从现在重新算起
    erase(id, s, now) {
      const f = this._find(id, s);
      if (!f) return false;
      this.snap(); f.fuse();
      if (f.live) f.x.s = now; else this.d.sessions = this.d.sessions.filter((v) => v !== f.x);
      this._tidy(now);
      return true;
    }

    // 整段改成另一件事；keep 为真时原来的也留着，表示那段时间两件同时在做
    reassign(id, s, to, now, keep) {
      const f = this._find(id, s), d = this.d;
      if (!f || !this.activity(to) || to === id) return false;
      this.snap(); f.fuse();
      if (!keep) { if (f.live) d.live = d.live.filter((v) => v !== f.x); else d.sessions = d.sessions.filter((v) => v !== f.x); }
      if (f.live && to !== IDLE) {
        const c = d.live.find((v) => v.id === to);
        if (c) c.s = Math.min(c.s, s); else d.live.push({ id: to, s, ...(f.x.till && !keep ? { till: f.x.till } : {}) });
      } else d.sessions.push({ id: to, s, e: f.live ? now : f.x.e });
      this._tidy(now);
      return true;
    }

    // 改一段的起止时间。前后紧挨着的那件跟着这条边一起动；够不着的不受影响，也不会被整段盖掉
    retime(id, s, ns, ne, now) {
      const f = this._find(id, s), d = this.d;
      if (!f) return false;
      const x = f.x, S = s, E = f.live ? now : x.e;
      ne = f.live ? now : Math.min(ne, now);
      if (!(ne - ns >= 1000) || (ns === S && ne === E)) return false;
      this.snap(); f.fuse();
      const others = d.sessions.concat(d.live).filter((v) => v !== x), near = (p, q) => Math.abs(p - q) < TOUCH;
      // 这条边只属于这一件时，才带着邻居动
      const before = ns !== S && !others.some((v) => near(v.s, S)) ? others.filter((v) => near(v.e, S)) : [];
      const after = ne !== E && !others.some((v) => near(v.e, E)) ? others.filter((v) => near(v.s, E)) : [];
      const a = Math.min(ns, E), z = Math.max(ne, S);
      for (const v of before) if (a - v.s >= 1000) v.e = a;
      for (const v of after) if ((v.e ?? now) - z >= 1000 || v.e == null) v.s = z;
      x.s = ns; if (!f.live) x.e = ne;
      this._tidy(now);
      return true;
    }

    _end(c, t) { if (t > c.s) this.d.sessions.push({ id: c.id, s: c.s, e: t }); }

    _tidy(now) {
      const d = this.d, by = new Map();
      for (const v of d.sessions) by.has(v.id) ? by.get(v.id).push(v) : by.set(v.id, [v]);
      for (const [id, l] of by) by.set(id, merge(l));
      const join = (c) => { const l = by.get(c.id) || []; while (l.length && c.s - l[l.length - 1].e < TOUCH) c.s = Math.min(c.s, l.pop().s); return c; };
      const busy = d.live.filter((v) => v.id !== IDLE).map((c) => join({ id: c.id, s: c.s, ...(c.till ? { till: c.till } : {}) })).sort((a, b) => a.s - b.s);
      const cover = union([...by.values()].flat().concat(busy.map((c) => ({ id: c.id, s: c.s, e: Infinity }))));
      const rest = busy.length ? null : { id: IDLE, s: (d.live.find((v) => v.id === IDLE) || { s: now }).s }, idle = by.get(IDLE) || [];
      if (rest && cover.length && cover[cover.length - 1][1] > rest.s) { const t = cover[cover.length - 1][1]; idle.push({ id: IDLE, s: rest.s, e: t }); rest.s = t; }
      const free = []; let i = 0;
      for (const v of merge(idle)) {
        let t = v.s;
        while (i < cover.length && cover[i][1] <= t) i++;
        for (let j = i; j < cover.length && cover[j][0] < v.e; j++) { if (cover[j][0] > t) free.push({ id: IDLE, s: t, e: cover[j][0] }); t = Math.max(t, cover[j][1]); }
        if (v.e > t) free.push({ id: IDLE, s: t, e: v.e });
      }
      by.set(IDLE, free);
      d.live = rest ? [join(rest)] : busy;
      d.sessions = [...by.values()].flat().filter((v) => v.e - v.s >= 1000).sort((a, b) => a.s - b.s || a.e - b.e);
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
      if (this.doing(id)) this.toggle(id, now);
      if (a.archived) return true;
      a.archived = true; this._shelve();
      return true;
    }
    restore(id, now) {
      const a = this.activity(id);
      if (!a) return false;
      const back = (a.plans || []).filter((p) => p.s > now); // 收着的时候已经过了点的，就不要了
      delete a.archived; delete a.plans;
      for (const p of back) this._plans(p);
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
  const all = (d, now) => d.sessions.concat(d.live.map((c) => ({ id: c.id, s: c.s, e: Math.max(now, c.s), live: true })));
  // 每件事各算各的；几件同时做时，加起来会比实际过去的时间多，总数要用 real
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
  // 看的时候只到分钟：整屏只留大时钟一个在跳。long 用在宽的地方，brief 用在窄格子里
  const long = (ms) => { const m = Math.floor(Math.max(0, ms) / 6e4), h = Math.floor(m / 60); return h ? h + L('小时', 'h') + (m % 60 ? L('', ' ') + (m % 60) + L('分', 'm') : '') : m ? m + L('分', 'm') : L('不到1分', '<1m'); };
  const brief = (ms) => (ms < 36e5 ? long(ms) : +(Math.floor(ms / 36e4) / 10).toFixed(1) + L('小时', 'h'));
  const hm = (t) => { const d = new Date(t); return d.getHours() + ':' + p2(d.getMinutes()); };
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
  // 实际过去的时间：同时做几件也只算一次
  const real = (list) => union(list).reduce((a, [s, e]) => a + e - s, 0);
  // 画堆叠的柱子用：同时做的那段平分给几件事，叠起来正好是实际过去的时间
  const weigh = (list) => {
    const l = list.filter((v) => v.id !== IDLE && v.e > v.s).sort((a, b) => a.s - b.s), cuts = [...new Set(l.flatMap((v) => [v.s, v.e]))].sort((a, b) => a - b), out = [];
    let i = 0, on = [];
    for (let k = 0; k < cuts.length - 1; k++) {
      const s = cuts[k], e = cuts[k + 1];
      on = on.filter((v) => v.e > s);
      while (i < l.length && l[i].s <= s) on.push(l[i++]);
      for (const v of on) out.push({ id: v.id, s, e, w: 1 / on.length });
    }
    return out;
  };
  // 同时做着两件以上的时间
  const together = (list) => weigh(list).reduce((a, v) => a + (v.w < 1 ? (v.e - v.s) * v.w : 0), 0);
  // 画日历用：同一件事中间只断了不到一分钟的，连成一块。误点几秒再点回来，不该把一段切成几截
  const runs = (list) => {
    const out = [], last = new Map();
    for (const v of [...list].sort((a, b) => a.s - b.s)) {
      const p = v.id !== IDLE && last.get(v.id);
      if (p && v.s - p.e < MIN) { p.e = Math.max(p.e, v.e); if (v.live) p.live = true; } else { const c = { ...v }; out.push(c); last.set(v.id, c); }
    }
    return out;
  };
  // 正在做的这件，从什么时候算起：跟日历上那一块的开头一致
  const since = (d, c) => { let s = c.s; if (c.id !== IDLE) for (const v of d.sessions.filter((x) => x.id === c.id).sort((a, b) => b.s - a.s)) { if (s - v.e < MIN) s = Math.min(s, v.s); else break; } return s; };
  // 并排画：给每段加上第几列 at、一共几列 of。交接时重叠不到一分钟的不分列
  const lanes = (list) => {
    const out = list.map((v) => ({ ...v })).sort((a, b) => a.s - b.s || b.e - a.e); let group = [], ends = [], far = -Infinity;
    const close = () => { for (const v of group) v.of = ends.length; group = []; ends = []; };
    for (const v of out) {
      if (v.s > far - MIN) { close(); far = -Infinity; }
      let k = ends.findIndex((e) => v.s > e - MIN); if (k < 0) k = ends.length;
      ends[k] = v.e; v.at = k; group.push(v); far = Math.max(far, v.e);
    }
    close(); return out;
  };
  // 日历上没有记录的凌晨，收起来能让白天宽松一倍：返回 [从, 到] 几点，不值得收就是 null。
  // used 是用到了的钟点；只收 8 点以前的，这样一周一周翻过去，刻度大多不变。第一段记录前面留一小时，好往前拖
  const night = (used) => {
    let best = null;
    for (let a = 0; a < 8; a++) { if (used.has(a)) continue; let b = a; while (b < 8 && !used.has(b)) b++; if (used.has(b)) b--; if (b - a >= 3 && (!best || b - a > best[1] - best[0])) best = [a, b]; while (a < 8 && !used.has(a)) a++; }
    return best;
  };
  // 点在空白处 t，猜要补的是哪一段：前后都有记录、空当不到两小时，就是整个空当；更长的取点到的那一小时
  const blank = (list, t, lo, hi, day) => {
    const g = free(list, lo, hi).find(([s, e]) => s <= t && t < e), H = 60 * MIN;
    if (!g || g[1] - g[0] < MIN) return null;
    if (g[1] - g[0] <= 2 * H) return g;
    const s = Math.max(g[0], day + Math.floor((t - day) / (H / 2)) * (H / 2)), e = Math.min(g[1], s + H);
    return [Math.max(g[0], e - H), e];
  };
  // 微调一格：走到下一个 5 分钟；中间有别的记录的边，就先停在那条边上，不留缝也不压过去
  const nudge = (t, dir, edges = []) => {
    const k = 5 * MIN, n = dir > 0 ? Math.floor(t / k) * k + k : Math.ceil(t / k) * k - k;
    return edges.filter((e) => (e - t) * dir >= 1000 && (e - n) * dir < 0).sort((a, b) => (a - b) * dir)[0] ?? n;
  };
  // 正在做的事合起来怎么称呼
  const title = (d) => { const n = d.live.map((c) => (d.activities.find((a) => a.id === c.id) || {}).name || ''); return n.length > 2 ? L(`${n[0]} 等 ${n.length} 件`, `${n[0]} + ${n.length - 1} more`) : n.join(' + '); };
  // 按时间格子累计，edges 是格子边界；返回每格 { 事: 毫秒 }
  const bucket = (list, edges) => {
    const out = edges.slice(1).map(() => ({}));
    for (const v of list) for (let i = 0; i < out.length; i++) {
      const t = Math.min(v.e, edges[i + 1]) - Math.max(v.s, edges[i]);
      if (t > 0) out[i][v.id] = (out[i][v.id] || 0) + t * (v.w ?? 1);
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
        out[h][v.id] = (out[h][v.id] || 0) + (z - t) * (v.w ?? 1);
        t = z;
      }
    }
    return out;
  };
  return Object.assign(Store, { IDLE, MIN, dayStart, addDays, weekStart, all, totals, dur, long, brief, hm, clock, rangeStart, shift, slices, bucket, byHour, union, free, real, weigh, together, runs, since, lanes, night, blank, nudge, title });
});
