// 各系统上跟窗口、鼠标、屏幕打交道的部分。
// 坐标单位：Mac 用“点”，Windows 用物理像素；左上角为原点。s 是一个界面像素等于多少单位。
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rect { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }
#[derive(Clone, Debug, PartialEq)]
pub struct Display { pub id: f64, pub work: Rect, pub s: f64 }

#[cfg(target_os = "macos")]
mod imp {
    use super::*;
    use objc2::runtime::{AnyClass, AnyObject, Bool, ClassBuilder, Sel};
    use objc2::{class, msg_send, sel, ClassType, MainThreadMarker};
    use objc2_app_kit::{NSEvent, NSPanel, NSScreen, NSWindow};
    use objc2_foundation::{NSPoint, NSRect, NSSize, NSString};
    use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::Relaxed};
    use tauri::WebviewWindow;

    static TYPING: AtomicBool = AtomicBool::new(false);
    static TOP: AtomicU64 = AtomicU64::new(0); // 主屏高度，用来把左下角原点换成左上角

    fn ns(win: &WebviewWindow) -> &NSWindow { unsafe { &*(win.ns_window().unwrap() as *const NSWindow) } }
    extern "C-unwind" fn can_key(_: *mut AnyObject, _: Sel) -> Bool { Bool::new(TYPING.load(Relaxed)) }
    extern "C-unwind" fn no(_: *mut AnyObject, _: Sel) -> Bool { Bool::NO }

    // 换成“不抢焦点的面板”：点它的时候，你正在用的软件不会失去焦点
    pub fn setup_bar(win: &WebviewWindow) {
        let w = ns(win);
        unsafe {
            let cls: &AnyClass = match ClassBuilder::new(c"OneTimePanel", NSPanel::class()) {
                Some(mut b) => {
                    b.add_method(sel!(canBecomeKeyWindow), can_key as extern "C-unwind" fn(_, _) -> _);
                    b.add_method(sel!(canBecomeMainWindow), no as extern "C-unwind" fn(_, _) -> _);
                    b.register()
                }
                None => class!(OneTimePanel),
            };
            objc2::ffi::object_setClass(w as *const _ as *mut AnyObject, cls);
            let mask: usize = msg_send![w, styleMask];
            let _: () = msg_send![w, setStyleMask: mask | (1usize << 7)]; // nonactivatingPanel
            let _: () = msg_send![w, setLevel: 3isize]; // floating
            let _: () = msg_send![w, setCollectionBehavior: (1usize << 0) | (1usize << 4) | (1usize << 6) | (1usize << 8)]; // 所有桌面、不随切换移动、全屏时也在
            let _: () = msg_send![w, setHidesOnDeactivate: false];
            let _: () = msg_send![w, setHasShadow: false];
        }
    }
    pub fn chinese() -> bool { objc2_foundation::NSLocale::preferredLanguages().firstObject().is_some_and(|l| l.to_string().starts_with("zh")) }
    pub fn keep_awake() { // 不让系统把后台计时暂停掉；不影响电脑休眠
        unsafe {
            let info: *mut AnyObject = msg_send![class!(NSProcessInfo), processInfo];
            let why = NSString::from_str("记录时间");
            let t: *mut AnyObject = msg_send![info, beginActivityWithOptions: 0x00EF_FFFFu64, reason: &*why];
            let _: *mut AnyObject = msg_send![t, retain];
        }
    }
    // 网页内核默认把动画压在 60 帧左右，低电量模式再减半成 30 帧。关掉这个限制，跟着屏幕刷新率走。
    // 这不是公开接口，所以每一步都先确认存在；找不到就保持默认。
    pub fn smooth(win: &WebviewWindow) {
        let _ = win.with_webview(|v| unsafe {
            let Some(cls) = AnyClass::get(c"WKPreferences") else { return };
            let conf: *mut AnyObject = msg_send![v.inner() as *mut AnyObject, configuration];
            let prefs: *mut AnyObject = msg_send![conf, preferences];
            let known: bool = msg_send![cls, respondsToSelector: sel!(_features)];
            let can: bool = msg_send![prefs, respondsToSelector: sel!(_setEnabled:forFeature:)];
            if !known || !can { return }
            let name = NSString::from_str("PreferPageRenderingUpdatesNear60FPSEnabled");
            let list: *mut AnyObject = msg_send![cls, _features];
            let n: usize = msg_send![list, count];
            for i in 0..n {
                let f: *mut AnyObject = msg_send![list, objectAtIndex: i];
                let key: *mut AnyObject = msg_send![f, key];
                let hit: bool = msg_send![&*name, isEqual: key];
                if hit { let _: () = msg_send![prefs, _setEnabled: false, forFeature: f]; return }
            }
        });
    }
    pub fn show_bar(win: &WebviewWindow) { ns(win).orderFrontRegardless() }
    pub fn ignore(win: &WebviewWindow, on: bool) { let _ = win.set_ignore_cursor_events(on); }
    pub fn typing(win: &WebviewWindow, on: bool) {
        let w = ns(win);
        TYPING.store(on, Relaxed);
        if on { w.makeKeyAndOrderFront(None); } else { w.orderOut(None); w.orderFrontRegardless(); }
    }
    pub fn displays(_: &WebviewWindow) -> Vec<Display> {
        let Some(mt) = MainThreadMarker::new() else { return vec![] };
        let list = NSScreen::screens(mt);
        let mut out = vec![];
        for (i, sc) in list.iter().enumerate() {
            let f = sc.frame();
            if i == 0 { TOP.store(f.size.height.to_bits(), Relaxed); }
            let top = f64::from_bits(TOP.load(Relaxed)); let v = sc.visibleFrame();
            let id: f64 = unsafe {
                let d: *mut AnyObject = msg_send![&*sc, deviceDescription];
                let k = NSString::from_str("NSScreenNumber");
                let n: *mut AnyObject = msg_send![d, objectForKey: &*k];
                if n.is_null() { 0.0 } else { let u: u32 = msg_send![n, unsignedIntValue]; u as f64 }
            };
            out.push(Display { id, work: Rect { x: v.origin.x, y: top - v.origin.y - v.size.height, w: v.size.width, h: v.size.height }, s: 1.0 });
        }
        out
    }
    pub fn cursor(_: &WebviewWindow) -> (f64, f64) { let p = NSEvent::mouseLocation(); (p.x, f64::from_bits(TOP.load(Relaxed)) - p.y) }
    pub fn set_frame(win: &WebviewWindow, r: Rect) {
        let top = f64::from_bits(TOP.load(Relaxed));
        ns(win).setFrame_display(NSRect::new(NSPoint::new(r.x, top - r.y - r.h), NSSize::new(r.w, r.h)), true);
    }
}

#[cfg(windows)]
mod imp {
    use super::*;
    use std::sync::atomic::{AtomicIsize, Ordering::Relaxed};
    use tauri::WebviewWindow;
    use windows::core::BOOL;
    use windows::Win32::Foundation::*;
    use windows::Win32::Graphics::Gdi::*;
    use windows::Win32::UI::HiDpi::*;
    use windows::Win32::UI::WindowsAndMessaging::*;
    static BEFORE: AtomicIsize = AtomicIsize::new(0);
    fn h(win: &WebviewWindow) -> HWND { HWND(win.hwnd().unwrap().0 as _) }
    // 样式自己改，不走外壳库：它每次改样式都会重新“显示”一次窗口，会抢走你正在用的软件的焦点
    fn style(win: &WebviewWindow, add: WINDOW_EX_STYLE, del: WINDOW_EX_STYLE) { unsafe { let e = GetWindowLongPtrW(h(win), GWL_EXSTYLE); SetWindowLongPtrW(h(win), GWL_EXSTYLE, (e & !(del.0 as isize)) | add.0 as isize); } }
    const NONE: WINDOW_EX_STYLE = WINDOW_EX_STYLE(0);
    pub fn chinese() -> bool { unsafe { windows::Win32::Globalization::GetUserDefaultUILanguage() & 0x3ff == 4 } } // 低 10 位是语种，4 是中文
    pub fn setup_bar(_: &WebviewWindow) {}
    pub fn smooth(_: &WebviewWindow) {}
    pub fn ignore(win: &WebviewWindow, on: bool) { let f = WS_EX_TRANSPARENT | WS_EX_LAYERED; if on { style(win, f, NONE) } else { style(win, NONE, f) } }
    pub fn keep_awake() {}
    pub fn show_bar(win: &WebviewWindow) { let _ = win.show(); style(win, WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW, NONE); unsafe { let _ = SetWindowPos(h(win), Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE); } }
    pub fn typing(win: &WebviewWindow, on: bool) {
        unsafe {
            if on {
                BEFORE.store(GetForegroundWindow().0 as isize, Relaxed);
                style(win, NONE, WS_EX_NOACTIVATE);
                let _ = SetForegroundWindow(h(win)); let _ = win.set_focus();
            } else {
                style(win, WS_EX_NOACTIVATE, NONE);
                let b = BEFORE.load(Relaxed); if b != 0 && GetForegroundWindow() == h(win) { let _ = SetForegroundWindow(HWND(b as _)); }
            }
        }
    }
    unsafe extern "system" fn each(m: HMONITOR, _: HDC, _: *mut RECT, l: LPARAM) -> BOOL {
        let v = &mut *(l.0 as *mut Vec<Display>);
        let mut i = MONITORINFOEXW::default(); i.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
        if GetMonitorInfoW(m, &mut i as *mut _ as *mut MONITORINFO).as_bool() {
            let (mut dx, mut dy) = (96, 96); let _ = GetDpiForMonitor(m, MDT_EFFECTIVE_DPI, &mut dx, &mut dy);
            let r = i.monitorInfo.rcWork; let id = i.szDevice.iter().take_while(|c| **c != 0).fold(7u32, |a, c| a.wrapping_mul(31).wrapping_add(*c as u32)) as f64;
            let d = Display { id, work: Rect { x: r.left as f64, y: r.top as f64, w: (r.right - r.left) as f64, h: (r.bottom - r.top) as f64 }, s: dx as f64 / 96.0 };
            if i.monitorInfo.dwFlags & 1 != 0 { v.insert(0, d) } else { v.push(d) }
        }
        true.into()
    }
    pub fn displays(_: &WebviewWindow) -> Vec<Display> { let mut v: Vec<Display> = vec![]; unsafe { let _ = EnumDisplayMonitors(None, None, Some(each), LPARAM(&mut v as *mut _ as isize)); } v }
    pub fn cursor(_: &WebviewWindow) -> (f64, f64) { let mut p = POINT::default(); unsafe { let _ = GetCursorPos(&mut p); } (p.x as f64, p.y as f64) }
    pub fn set_frame(win: &WebviewWindow, r: Rect) { unsafe { let _ = SetWindowPos(h(win), None, r.x.round() as i32, r.y.round() as i32, r.w.round() as i32, r.h.round() as i32, SWP_NOZORDER | SWP_NOACTIVATE); } }
}

#[cfg(target_os = "linux")]
mod imp { // 只用来在开发机上跑
    use super::*;
    use tauri::{PhysicalPosition, PhysicalSize, WebviewWindow};
    pub fn chinese() -> bool { std::env::var("LANG").is_ok_and(|l| l.starts_with("zh")) }
    pub fn setup_bar(_: &WebviewWindow) {}
    pub fn smooth(_: &WebviewWindow) {}
    pub fn keep_awake() {}
    pub fn show_bar(win: &WebviewWindow) { let _ = win.show(); }
    pub fn ignore(win: &WebviewWindow, on: bool) { let _ = win.set_ignore_cursor_events(on); }
    pub fn typing(win: &WebviewWindow, on: bool) { if on { let _ = win.set_focus(); } }
    pub fn displays(win: &WebviewWindow) -> Vec<Display> {
        win.available_monitors().unwrap_or_default().iter().enumerate().map(|(i, m)| { let r = m.work_area(); Display { id: i as f64, work: Rect { x: r.position.x as f64, y: r.position.y as f64, w: r.size.width as f64, h: r.size.height as f64 }, s: m.scale_factor() } }).collect()
    }
    pub fn cursor(win: &WebviewWindow) -> (f64, f64) { win.cursor_position().map(|p| (p.x, p.y)).unwrap_or((-1e4, -1e4)) }
    pub fn set_frame(win: &WebviewWindow, r: Rect) { let _ = win.set_size(PhysicalSize::new(r.w.round() as u32, r.h.round() as u32)); let _ = win.set_position(PhysicalPosition::new(r.x.round() as i32, r.y.round() as i32)); }
}
pub use imp::*;
