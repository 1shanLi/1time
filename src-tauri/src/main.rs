#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod bar;
mod platform;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent, Wry};
use tauri_plugin_autostart::ManagerExt;

// ———————————————— 数据：一个 JSON 文件，先写临时文件再替换 ————————————————
// 软件早先叫“在做”，记录也放在那个名字的文件夹里：第一次打开时整个改名过来，改不了就继续用原来的
fn dir(app: &AppHandle) -> PathBuf {
    if let Some(d) = std::env::var_os("ONETIME_DATA") { return d.into() }
    let base = app.path().data_dir().unwrap(); let (new, old) = (base.join("1time"), base.join("在做"));
    if !new.exists() && old.exists() && fs::rename(&old, &new).is_err() { return old }
    new
}
fn read(p: &PathBuf) -> Option<String> {
    let s = fs::read_to_string(p).ok()?; let v: Value = serde_json::from_str(&s).ok()?;
    (v["activities"].is_array() && v["sessions"].is_array()).then_some(s)
}
#[tauri::command]
fn load(app: AppHandle) -> Option<String> {
    let d = dir(&app); let _ = fs::create_dir_all(&d);
    let (f, bak) = (d.join("data.json"), d.join("data.backup.json"));
    if let Some(s) = read(&f) {
        let _ = fs::copy(&f, &bak);
        // 同一时间只能做一件事的旧格式，换成新格式之前单独留一份，不再改动它
        let old = d.join("data.v1.json"); if !old.exists() && serde_json::from_str::<Value>(&s).is_ok_and(|v| v["live"].is_null()) { let _ = fs::copy(&f, &old); }
        return Some(s)
    }
    if f.exists() { let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|t| t.as_millis()).unwrap_or(0); let _ = fs::rename(&f, d.join(format!("data.json.damaged-{t}"))); }
    read(&bak)
}
#[tauri::command]
fn save(app: AppHandle, text: String) -> Result<(), String> {
    let d = dir(&app); let tmp = d.join("data.json.tmp");
    fs::write(&tmp, text).and_then(|_| fs::rename(&tmp, d.join("data.json"))).map_err(|e| e.to_string())
}

// ———————————————— 日历窗口 ————————————————
#[derive(Deserialize, Serialize, Clone)]
struct Bounds { x: f64, y: f64, width: f64, height: f64 }
fn tone(t: &str) -> Option<tauri::Theme> { match t { "dark" => Some(tauri::Theme::Dark), "light" => Some(tauri::Theme::Light), _ => None } }
#[tauri::command]
async fn main_tone(app: AppHandle, title: String) { if let Some(w) = app.get_webview_window("main") { let _ = w.set_theme(tone(&title)); } }
// 日历靠窗口大小来放下一整天，所以窗口不能比屏幕能用的地方大，不然底下几个小时会被任务栏挡住。自己摆过的位置，放得下就不动
fn keep_in(w: &tauri::WebviewWindow, placed: bool) {
    let Some(m) = w.current_monitor().ok().flatten().or_else(|| w.primary_monitor().ok().flatten()) else { return };
    let (Ok(p), Ok(o), Ok(i)) = (w.outer_position(), w.outer_size(), w.inner_size()) else { return };
    let r = m.work_area();
    let one = |at: i32, len: u32, from: i32, room: u32| { let n = len.min(room); (if placed && n == len { at } else { at.clamp(from, from + (room - n) as i32) }, n) };
    let ((x, ow), (y, oh)) = (one(p.x, o.width, r.position.x, r.size.width), one(p.y, o.height, r.position.y, r.size.height));
    if (ow, oh) != (o.width, o.height) { let _ = w.set_size(tauri::PhysicalSize::new(ow - (o.width - i.width), oh - (o.height - i.height))); }
    if (x, y) != (p.x, p.y) { let _ = w.set_position(tauri::PhysicalPosition::new(x, y)); }
}
#[tauri::command]
async fn open_main(app: AppHandle, bounds: Option<Bounds>, title: String, bg: (u8, u8, u8)) -> Result<bool, String> {
    if let Some(w) = app.get_webview_window("main") { let _ = w.unminimize(); let _ = w.show(); let _ = w.set_focus(); return Ok(false) }
    let mut b = WebviewWindowBuilder::new(&app, "main", WebviewUrl::App("main.html".into())).title("1time").visible(false)
        .inner_size(1240.0, 820.0).min_inner_size(900.0, 520.0).background_color(tauri::window::Color(bg.0, bg.1, bg.2, 255));
    b = b.theme(tone(&title));
    let mut placed = false;
    if let Some(r) = bounds {
        placed = app.available_monitors().unwrap_or_default().iter().any(|m| {
            let (s, p, z) = (m.scale_factor(), m.position(), m.size()); let (x, y, w, h) = (p.x as f64 / s, p.y as f64 / s, z.width as f64 / s, z.height as f64 / s);
            r.x < x + w - 80.0 && r.x + r.width > x + 80.0 && r.y >= y - 10.0 && r.y < y + h - 80.0
        });
        b = b.inner_size(r.width.max(900.0), r.height.max(520.0));
        if placed { b = b.position(r.x, r.y); }
    }
    if !placed { b = b.center(); } // 居中会盖过指定的位置，只在没有位置时用
    let w = b.build().map_err(|e| e.to_string())?;
    platform::smooth(&w); keep_in(&w, placed);
    let a = app.clone();
    w.clone().on_window_event(move |e| match e {
        WindowEvent::CloseRequested { .. } => {
            let s = w.scale_factor().unwrap_or(1.0);
            if let (Ok(p), Ok(z)) = (w.outer_position(), w.inner_size()) { if !w.is_minimized().unwrap_or(false) { let _ = a.emit("main-bounds", Bounds { x: p.x as f64 / s, y: p.y as f64 / s, width: z.width as f64 / s, height: z.height as f64 / s }); } }
        }
        WindowEvent::Focused(_) | WindowEvent::Moved(_) | WindowEvent::Resized(_) => bar::dodge(&a),
        WindowEvent::Destroyed => { bar::dodge(&a); #[cfg(target_os = "macos")] let _ = a.set_activation_policy(tauri::ActivationPolicy::Accessory); }
        _ => {}
    });
    Ok(true)
}
#[tauri::command]
fn show_main(app: AppHandle) {
    let Some(w) = app.get_webview_window("main") else { return };
    if w.is_visible().unwrap_or(false) { return } // 已经露面就不再抢焦点
    #[cfg(target_os = "macos")] let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);
    let _ = w.show(); let _ = w.set_focus(); bar::dodge(&app);
}

// ———————————————— 托盘 / 菜单栏 ————————————————
struct TrayItems { show: CheckMenuItem<Wry>, themes: Vec<(String, CheckMenuItem<Wry>)> }
#[tauri::command]
fn tray_sync(app: AppHandle, name: String, theme: String, shown: bool) {
    if let Some(t) = app.tray_by_id("tray") { let _ = t.set_tooltip(Some(format!("1time：{name}"))); }
    if let Some(s) = app.state::<Mutex<Option<TrayItems>>>().lock().unwrap().as_ref() { let _ = s.show.set_checked(shown); for (id, i) in &s.themes { let _ = i.set_checked(*id == theme); } }
}
#[tauri::command]
fn open_folder(app: AppHandle) {
    let d = dir(&app);
    let _ = std::process::Command::new(if cfg!(target_os = "macos") { "open" } else if cfg!(windows) { "explorer" } else { "xdg-open" }).arg(d).spawn();
}
fn tray(app: &AppHandle) -> tauri::Result<()> {
    let item = |id: &str, t: &str| MenuItem::with_id(app, id, t, true, None::<&str>);
    let show = CheckMenuItem::with_id(app, "show", "显示小条", true, true, None::<&str>)?;
    let themes: Vec<(String, CheckMenuItem<Wry>)> = [("code", "代码"), ("pixel", "像素"), ("apple", "Apple"), ("paper", "稿纸")].iter().map(|(id, t)| Ok((id.to_string(), CheckMenuItem::with_id(app, format!("theme:{id}"), t, true, false, None::<&str>)?))).collect::<tauri::Result<_>>()?;
    let refs: Vec<&dyn IsMenuItem<Wry>> = themes.iter().map(|(_, i)| i as &dyn IsMenuItem<Wry>).collect();
    let login = CheckMenuItem::with_id(app, "login", "开机自动打开", true, app.autolaunch().is_enabled().unwrap_or(false), None::<&str>)?;
    let sep = || PredefinedMenuItem::separator(app);
    let menu = Menu::with_items(app, &[&item("cal", "打开日历")?, &sep()?, &show, &Submenu::with_items(app, "风格", true, &refs)?, &item("home", "小条回到右下角")?, &login, &item("folder", "打开数据文件夹")?, &sep()?, &item("quit", "退出")?])?;
    let mut t = TrayIconBuilder::with_id("tray").menu(&menu).show_menu_on_left_click(cfg!(target_os = "macos"));
    t = if cfg!(target_os = "macos") { t.icon_templated(tauri::include_image!("../src/assets/trayTemplate@2x.png")) } else { t.icon(tauri::include_image!("../src/assets/tray.png")) };
    t.on_menu_event(move |a, e| match e.id().as_ref() {
        "quit" => { let _ = a.emit("menu", "quit"); let a = a.clone(); std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_millis(1500)); a.exit(0) }); }
        "login" => { let m = a.autolaunch(); let on = m.is_enabled().unwrap_or(false); let _ = if on { m.disable() } else { m.enable() }; let _ = login.set_checked(m.is_enabled().unwrap_or(false)); }
        "folder" => open_folder(a.clone()),
        id => { let _ = a.emit("menu", id); }
    }).on_tray_icon_event(|t, e| if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e { if !cfg!(target_os = "macos") { let _ = t.app_handle().emit("menu", "open"); } }).build(app)?;
    *app.state::<Mutex<Option<TrayItems>>>().lock().unwrap() = Some(TrayItems { show, themes });
    Ok(())
}
#[tauri::command]
fn open_at_start() -> bool { std::env::var_os("ONETIME_OPEN").is_some() }
#[tauri::command]
fn quit(app: AppHandle) { app.exit(0) }

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|a, _, _| { let _ = a.emit("menu", "open"); }))
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .manage(bar::Shared::default()).manage(Mutex::new(None::<TrayItems>))
        .invoke_handler(tauri::generate_handler![load, save, open_main, main_tone, show_main, tray_sync, quit, open_at_start, bar::bar_hit, bar::bar_place, bar::bar_focus, bar::bar_show, bar::bar_drag, bar::bar_drop])
        .setup(|app| {
            #[cfg(target_os = "macos")] app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            let h = &app.handle().clone();
            #[cfg(target_os = "macos")] {
                let p = |t: &str, k: fn(&AppHandle, Option<&str>) -> tauri::Result<PredefinedMenuItem<Wry>>| k(h, Some(t));
                app.set_menu(Menu::with_items(h, &[
                    &Submenu::with_items(h, "1time", true, &[&p("隐藏", PredefinedMenuItem::hide)?, &PredefinedMenuItem::separator(h)?, &p("退出 1time", PredefinedMenuItem::quit)?])?,
                    &Submenu::with_items(h, "编辑", true, &[&p("剪切", PredefinedMenuItem::cut)?, &p("拷贝", PredefinedMenuItem::copy)?, &p("粘贴", PredefinedMenuItem::paste)?, &p("全选", PredefinedMenuItem::select_all)?])?,
                    &Submenu::with_items(h, "窗口", true, &[&p("最小化", PredefinedMenuItem::minimize)?, &p("关闭", PredefinedMenuItem::close_window)?])?,
                ])?)?;
            }
            platform::keep_awake();
            let b = WebviewWindowBuilder::new(h, "bar", WebviewUrl::App("bar.html".into())).title("1time").visible(false).inner_size(444.0, 200.0)
                .decorations(false).transparent(true).shadow(false).resizable(false).maximizable(false).minimizable(false).skip_taskbar(true).always_on_top(true)
                .focused(false).focusable(cfg!(target_os = "linux")).accept_first_mouse(true).background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled).build()?;
            platform::setup_bar(&b);
            platform::smooth(&b);
            #[cfg(target_os = "macos")] if let Ok(d) = app.path().home_dir() { // 改名前设过开机启动的，换成新的
                let old = d.join("Library/LaunchAgents/Zaizuo.plist"); if old.exists() && app.autolaunch().enable().is_ok() { let _ = fs::remove_file(old); }
            }
            tray(h)?;
            bar::watch(h.clone());
            Ok(())
        })
        .build(tauri::generate_context!()).expect("启动失败");
    app.run(|_a, _e| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen { .. } = _e { let _ = _a.emit("menu", "open"); }
        if let tauri::RunEvent::ExitRequested { code: None, api, .. } = _e { api.prevent_exit(); }
    });
}
