// 角落小条的位置、鼠标、拖动。窗口本身比看得见的部分大，展开时不用改窗口尺寸，动画才不会抖。
use crate::platform::{self as os, Display, Rect};
use serde::{Deserialize, Serialize};
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

const SHADOW: f64 = 36.0; const SNAP: f64 = 40.0; const MARGIN: f64 = 10.0;

#[derive(Clone, Serialize, Deserialize)]
pub struct Place { side: String, dx: f64, vside: String, dy: f64, #[serde(default)] display: Option<f64> }
#[derive(Clone, Copy, Deserialize)]
pub struct R { x: f64, y: f64, w: f64, h: f64 }
#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Hit { rect: R, open: bool, pill: f64, pill_h: f64, panel: f64, full: f64 }
#[derive(Clone, Serialize)]
struct Geo { w: f64, h: f64, side: String, up: bool, inset: f64, #[serde(rename = "pillV")] pill_v: f64, max: f64, width: f64, s: f64 }

struct Slide { t0: Instant, from: (f64, f64), to: (f64, f64) }
pub struct Bar { place: Place, screens: Vec<Display>, pill: (f64, f64, f64, f64), hit: Option<Hit>, frame: Rect, s: f64, geo: Option<Geo>, inside: bool, drag: Option<(f64, f64)>, slide: Option<Slide>, last: (f64, f64), shown: bool, away: bool }
pub struct Shared(pub Mutex<Bar>);

impl Default for Shared {
    fn default() -> Self {
        Shared(Mutex::new(Bar { place: Place { side: "right".into(), dx: MARGIN, vside: "bottom".into(), dy: MARGIN, display: None }, screens: vec![], pill: (160.0, 44.0, 372.0, 600.0), hit: None, frame: Rect { x: 0.0, y: 0.0, w: 0.0, h: 0.0 }, s: 1.0, geo: None, inside: false, drag: None, slide: None, last: (0.0, 0.0), shown: false, away: false }))
    }
}
fn lock(app: &AppHandle) -> MutexGuard<'_, Bar> { app.state::<Shared>().inner().0.lock().unwrap_or_else(|e| e.into_inner()) }
fn win(app: &AppHandle) -> Option<WebviewWindow> { app.get_webview_window("bar") }
fn clamp(v: f64, a: f64, b: f64) -> f64 { v.min(b).max(a) }
fn on_main(app: &AppHandle, f: impl FnOnce(&AppHandle) + Send + 'static) { let a = app.clone(); let _ = app.run_on_main_thread(move || f(&a)); }

impl Bar {
    fn screen(&self) -> Option<Display> { self.screens.iter().find(|d| Some(d.id) == self.place.display).or(self.screens.first()).cloned() }
    // 收起时小条的位置，单位是界面像素
    fn pill_at(&self, wa: Rect) -> (f64, f64) {
        let (p, (w, h, ..)) = (&self.place, self.pill);
        let x = if p.side == "right" { wa.x + wa.w - p.dx - w } else { wa.x + p.dx };
        let y = if p.vside == "bottom" { wa.y + wa.h - p.dy - h } else { wa.y + p.dy };
        (clamp(x, wa.x + MARGIN, wa.x + wa.w - w - MARGIN), clamp(y, wa.y + MARGIN, wa.y + wa.h - h - MARGIN))
    }
    // 小条现在在屏幕上的位置
    fn pill_now(&self) -> Option<Rect> {
        let (g, s, (w, h, ..)) = (self.geo.as_ref()?, self.s, self.pill);
        let x = self.frame.x + (if g.side == "right" { g.w - g.inset - w } else { g.inset }) * s;
        let y = self.frame.y + (if g.up { g.h - g.pill_v - h } else { g.pill_v }) * s;
        Some(Rect { x, y, w: w * s, h: h * s })
    }
}
fn css(r: Rect, s: f64) -> Rect { Rect { x: r.x / s, y: r.y / s, w: r.w / s, h: r.h / s } }

pub fn layout(app: &AppHandle) { on_main(app, layout_now) }
fn layout_now(app: &AppHandle) {
    let Some(w) = win(app) else { return };
    let mut b = lock(app);
    if b.drag.is_some() || b.slide.is_some() { return }
    if b.screens.is_empty() { b.screens = os::displays(&w); }
    let Some(d) = b.screen() else { return };
    let (wa, (pw, ph, panel, full)) = (css(d.work, d.s), b.pill);
    let (x, y) = b.pill_at(wa); let (right, up) = (b.place.side == "right", b.place.vside == "bottom");
    let max = (if up { y + ph - wa.y - MARGIN } else { wa.y + wa.h - MARGIN - y }).floor();
    let full = full.min(max);
    let top = (if up { y + ph - full - SHADOW } else { y - SHADOW }).max(wa.y);
    let bottom = if up { y + ph + SHADOW } else { y + full + SHADOW };
    let left = if right { x + pw - panel - SHADOW } else { x - SHADOW };
    let f = Rect { x: left.round(), y: top.round(), w: panel + SHADOW * 2.0, h: (bottom - top).round() };
    let geo = Geo { w: f.w, h: f.h, side: b.place.side.clone(), up, inset: SHADOW, pill_v: (if up { f.y + f.h - y - ph } else { y - f.y }).round(), max, width: panel, s: d.s };
    let u = Rect { x: (f.x * d.s).round(), y: (f.y * d.s).round(), w: (f.w * d.s).round(), h: (f.h * d.s).round() };
    let first = b.geo.is_none(); b.s = d.s; b.geo = Some(geo.clone());
    if b.frame != u { b.frame = u; drop(b); os::set_frame(&w, u); } else { drop(b); }
    let _ = app.emit("layout", geo);
    if first { dodge(app); }
}
// 日历窗口在最前面、又正好被小条压住时，小条先让开（日历左上角写着同样的事）；换到别的软件或关掉日历就回来
pub fn dodge(app: &AppHandle) {
    on_main(app, |a| {
        let front = a.get_webview_window("main").filter(|m| m.is_visible().unwrap_or(false) && m.is_focused().unwrap_or(false) && !m.is_minimized().unwrap_or(false));
        let area = front.and_then(|m| { let k = if cfg!(target_os = "macos") { m.scale_factor().ok()? } else { 1.0 }; let (p, z) = (m.outer_position().ok()?, m.outer_size().ok()?); Some(Rect { x: p.x as f64 / k, y: p.y as f64 / k, w: z.width as f64 / k, h: z.height as f64 / k }) });
        let Some(w) = win(a) else { return };
        let mut b = lock(a);
        if b.drag.is_some() || b.slide.is_some() { return }
        let away = area.is_some_and(|r| b.pill_now().is_some_and(|p| p.x < r.x + r.w && p.x + p.w > r.x && p.y < r.y + r.h && p.y + p.h > r.y));
        if away == b.away { return }
        b.away = away; b.inside = false; drop(b);
        if away { os::ignore(&w, true); let _ = a.emit("mouse", Mouse { inside: false, x: -1.0, y: -1.0 }); }
        let _ = a.emit("away", away);
    });
}

#[tauri::command]
pub fn bar_hit(app: AppHandle, v: Hit) {
    let mut b = lock(&app);
    let n = (v.pill, v.pill_h, v.panel, v.full); let o = b.pill;
    b.hit = Some(v);
    if (n.0 - o.0).abs().max((n.1 - o.1).abs()).max((n.2 - o.2).abs()).max((n.3 - o.3).abs()) > 0.5 { b.pill = n; drop(b); layout(&app); }
}
#[tauri::command]
pub fn bar_place(app: AppHandle, place: Place) { lock(&app).place = place; layout(&app); }
#[tauri::command]
pub fn bar_focus(app: AppHandle, on: bool) { on_main(&app, move |a| if let Some(w) = win(a) { if on { os::ignore(&w, false); } os::typing(&w, on); }); }
#[tauri::command]
pub fn bar_show(app: AppHandle, on: bool) { on_main(&app, move |a| if let Some(w) = win(a) { if on { os::show_bar(&w); os::ignore(&w, true); } else { let _ = w.hide(); } let mut b = lock(a); b.shown = on; b.inside = false; }); }
#[tauri::command]
pub fn bar_drag(app: AppHandle) {
    let Some(w) = win(&app) else { return };
    let (x, y) = os::cursor(&w); let mut b = lock(&app);
    if b.drag.is_none() { b.slide = None; b.drag = Some((x - b.frame.x, y - b.frame.y)); }
}
#[tauri::command]
pub fn bar_drop(app: AppHandle) {
    let mut b = lock(&app);
    if b.drag.take().is_none() { return }
    let (Some(Rect { x: px, y: py, .. }), s, (pw, ph, ..)) = (b.pill_now(), b.s, b.pill) else { return };
    let (cx, cy) = (px + pw * s / 2.0, py + ph * s / 2.0);
    let away = |d: &Display| { let r = d.work; (r.x - cx).max(cx - r.x - r.w).max(0.0).hypot((r.y - cy).max(cy - r.y - r.h).max(0.0)) };
    let Some(d) = b.screens.iter().min_by(|a, c| away(a).total_cmp(&away(c))).cloned() else { return };
    let (wa, x, y) = (css(d.work, d.s), px / d.s, py / d.s);
    let (l, r, t, m) = (x - wa.x, wa.x + wa.w - x - pw, y - wa.y, wa.y + wa.h - y - ph);
    let near = |v: f64| { let v = v.max(0.0); if v < SNAP { MARGIN } else { v } };
    b.place = Place { side: if r <= l { "right" } else { "left" }.into(), dx: near(l.min(r)), vside: if m <= t { "bottom" } else { "top" }.into(), dy: near(t.min(m)), display: Some(d.id) };
    let to = b.pill_at(wa); let from = (b.frame.x, b.frame.y);
    b.slide = Some(Slide { t0: Instant::now(), from, to: (from.0 + to.0 * d.s - px, from.1 + to.1 * d.s - py) }); // 靠近边缘时滑过去贴住
    let p = b.place.clone(); drop(b);
    let _ = app.emit("place", p);
}

#[derive(Clone, Serialize)]
struct Mouse { inside: bool, x: f64, y: f64 }

// 鼠标位置由这里读取，不依赖系统给后台窗口发悬停事件（Mac 和 Windows 在这点上行为不同）
pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        let (mut tick, mut look) = (Instant::now(), Instant::now());
        loop {
            let wait = step(&app);
            if tick.elapsed() > Duration::from_secs(30) { tick = Instant::now(); let _ = app.emit("tick", ()); }
            if look.elapsed() > Duration::from_secs(2) { // 接上、拔掉屏幕或改了分辨率
                look = Instant::now();
                on_main(&app, |a| { let Some(w) = win(a) else { return }; let now = os::displays(&w); let mut b = lock(a); if !now.is_empty() && now != b.screens { b.screens = now; drop(b); layout_now(a); } });
            }
            std::thread::sleep(Duration::from_millis(wait));
        }
    });
}
fn step(app: &AppHandle) -> u64 {
    let Some(w) = win(app) else { return 200 };
    let (cx, cy) = os::cursor(&w);
    let mut b = lock(app);
    if !b.shown || b.away { return 100 }
    if let Some((ox, oy)) = b.drag { move_to(app, &mut b, cx - ox, cy - oy); return 7 }
    if let Some(s) = &b.slide {
        let k = (s.t0.elapsed().as_secs_f64() / 0.13).min(1.0); let e = 1.0 - (1.0 - k).powi(3);
        let (x, y) = (s.from.0 + (s.to.0 - s.from.0) * e, s.from.1 + (s.to.1 - s.from.1) * e);
        move_to(app, &mut b, x, y);
        if k >= 1.0 { b.slide = None; b.inside = true; b.last = (-1.0, -1.0); drop(b); layout(app); } // 鼠标是否还在上面，交给下一次读取判断，界面才会收到“已离开”
        return 7;
    }
    let Some(h) = b.hit.clone() else { return 50 };
    let (x, y) = ((cx - b.frame.x) / b.s, (cy - b.frame.y) / b.s);
    let r = h.rect; let within = |m: f64| x >= r.x - m && x < r.x + r.w + m && y >= r.y - m && y < r.y + r.h + m;
    let now = within(if h.open { 6.0 } else { 0.0 });
    if now != b.inside {
        b.inside = now; b.last = (x, y); drop(b);
        os::ignore(&w, !now);
        let _ = app.emit("mouse", Mouse { inside: now, x, y });
    } else if now && h.open && b.last != (x, y) { b.last = (x, y); drop(b); let _ = app.emit("mouse", Mouse { inside: now, x, y }); }
    if now || h.open { 12 } else if within(260.0) { 16 } else { 50 } // 靠近时读得更勤，平时省电
}
fn move_to(app: &AppHandle, b: &mut Bar, x: f64, y: f64) {
    if (b.frame.x, b.frame.y) == (x, y) { return }
    b.frame.x = x; b.frame.y = y; let f = b.frame;
    on_main(app, move |a| if let Some(w) = win(a) { os::set_frame(&w, f) });
}
