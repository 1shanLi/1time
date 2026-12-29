#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod bar;
mod platform;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{fs, io::Write, path::{Path, PathBuf}, sync::Mutex, time::Duration};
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
// 确认真正写进硬盘了才替换，不然这时断电，换上去的可能是个空文件
fn store(d: &Path, text: &str) -> std::io::Result<()> {
    let (f, bak, tmp) = (d.join("data.json"), d.join("data.backup.json"), d.join("data.json.tmp"));
    let mut t = fs::File::create(&tmp)?; t.write_all(text.as_bytes())?; t.sync_all()?; drop(t);
    // 软件常常一开几个星期，备份不能只在打开时更新：超过一天就换成上一次存好的
    let fresh = fs::metadata(&bak).and_then(|m| m.modified()).is_ok_and(|t| t.elapsed().is_ok_and(|e| e < Duration::from_secs(86400)));
    if !fresh && f.exists() { let _ = fs::copy(&f, &bak); }
    fs::rename(&tmp, &f)
}
// 等硬盘写完要一点时间，放到后台做，不卡界面；先后顺序由 host.js 排好
#[tauri::command(async)]
fn save(app: AppHandle, text: String) -> Result<(), String> { store(&dir(&app), &text).map_err(|e| e.to_string()) }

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
async fn open_main(app: AppHandle, bounds: Option<Bounds>, title: String, lang: String, bg: (u8, u8, u8)) -> Result<bool, String> {
    if let Some(w) = app.get_webview_window("main") { let _ = w.unminimize(); let _ = w.show(); let _ = w.set_focus(); return Ok(false) }
    let mut b = WebviewWindowBuilder::new(&app, "main", WebviewUrl::App("main.html".into())).initialization_script(format!("window.LANG='{}'", if lang == "en" { "en" } else { "zh" })).title("1time").visible(false)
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

// ———————————————— 语言 ————————————————
// 界面里的字在 src/i18n.js，这里只管菜单
#[tauri::command]
fn sys_lang() -> &'static str { if platform::chinese() { "zh" } else { "en" } }
#[tauri::command]
fn set_lang(app: AppHandle, lang: String, pick: String) { let _ = menus(&app, lang == "en", &pick); }

// ———————————————— 托盘 / 菜单栏 ————————————————
struct TrayItems { show: CheckMenuItem<Wry>, login: CheckMenuItem<Wry>, themes: Vec<(String, CheckMenuItem<Wry>)> }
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
// 换语言时菜单整个重建；勾选状态随后由 tray_sync 补上
fn menus(app: &AppHandle, en: bool, pick: &str) -> tauri::Result<()> {
    let l = |zh: &'static str, e: &'static str| if en { e } else { zh };
    let item = |id: &str, t: &str| MenuItem::with_id(app, id, t, true, None::<&str>);
    let check = |id: &str, t: &str, on: bool| CheckMenuItem::with_id(app, id, t, true, on, None::<&str>);
    let show = check("show", l("显示小条", "Show the bar"), true)?;
    let themes: Vec<(String, CheckMenuItem<Wry>)> = [("code", l("代码", "Code")), ("pixel", l("像素", "Pixel")), ("apple", "Apple"), ("paper", l("稿纸", "Paper"))].iter().map(|(id, t)| Ok((id.to_string(), check(&format!("theme:{id}"), t, false)?))).collect::<tauri::Result<_>>()?;
    let langs: Vec<CheckMenuItem<Wry>> = [("auto", l("跟随系统", "Same as system")), ("zh", "中文"), ("en", "English")].iter().map(|(id, t)| check(&format!("lang:{id}"), t, *id == pick)).collect::<tauri::Result<_>>()?;
    let refs: Vec<&dyn IsMenuItem<Wry>> = themes.iter().map(|(_, i)| i as &dyn IsMenuItem<Wry>).collect();
    let lrefs: Vec<&dyn IsMenuItem<Wry>> = langs.iter().map(|i| i as &dyn IsMenuItem<Wry>).collect();
    let login = check("login", l("开机自动打开", "Open at login"), app.autolaunch().is_enabled().unwrap_or(false))?;
    let sep = || PredefinedMenuItem::separator(app);
    let menu = Menu::with_items(app, &[&item("cal", l("打开日历", "Open calendar"))?, &sep()?, &show, &Submenu::with_items(app, l("风格", "Style"), true, &refs)?, &Submenu::with_items(app, l("语言 Language", "Language 语言"), true, &lrefs)?, &item("home", l("小条回到右下角", "Move the bar back to the corner"))?, &login, &item("folder", l("打开数据文件夹", "Open data folder"))?, &sep()?, &item("quit", l("退出", "Quit"))?])?;
    if let Some(t) = app.tray_by_id("tray") { t.set_menu(Some(menu))?; }
    *app.state::<Mutex<Option<TrayItems>>>().lock().unwrap() = Some(TrayItems { show, login, themes });
    #[cfg(target_os = "macos")] {
        let p = |t: &str, k: fn(&AppHandle, Option<&str>) -> tauri::Result<PredefinedMenuItem<Wry>>| k(app, Some(t));
        app.set_menu(Menu::with_items(app, &[
            &Submenu::with_items(app, "1time", true, &[&p(l("隐藏", "Hide"), PredefinedMenuItem::hide)?, &sep()?, &p(l("退出 1time", "Quit 1time"), PredefinedMenuItem::quit)?])?,
            &Submenu::with_items(app, l("编辑", "Edit"), true, &[&p(l("剪切", "Cut"), PredefinedMenuItem::cut)?, &p(l("拷贝", "Copy"), PredefinedMenuItem::copy)?, &p(l("粘贴", "Paste"), PredefinedMenuItem::paste)?, &p(l("全选", "Select All"), PredefinedMenuItem::select_all)?])?,
            &Submenu::with_items(app, l("窗口", "Window"), true, &[&p(l("最小化", "Minimize"), PredefinedMenuItem::minimize)?, &p(l("关闭", "Close"), PredefinedMenuItem::close_window)?])?,
        ])?)?;
    }
    Ok(())
}
fn tray(app: &AppHandle) -> tauri::Result<()> {
    let mut t = TrayIconBuilder::with_id("tray").show_menu_on_left_click(cfg!(target_os = "macos"));
    t = if cfg!(target_os = "macos") { t.icon_templated(tauri::include_image!("../src/assets/trayTemplate@2x.png")) } else { t.icon(tauri::include_image!("../src/assets/tray.png")) };
    t.on_menu_event(move |a, e| match e.id().as_ref() {
        "quit" => { let _ = a.emit("menu", "quit"); let a = a.clone(); std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_millis(1500)); a.exit(0) }); }
        "login" => { let m = a.autolaunch(); let on = m.is_enabled().unwrap_or(false); let _ = if on { m.disable() } else { m.enable() }; if let Some(s) = a.state::<Mutex<Option<TrayItems>>>().lock().unwrap().as_ref() { let _ = s.login.set_checked(m.is_enabled().unwrap_or(false)); } }
        "folder" => open_folder(a.clone()),
        id => { let _ = a.emit("menu", id); }
    }).on_tray_icon_event(|t, e| if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e { if !cfg!(target_os = "macos") { let _ = t.app_handle().emit("menu", "open"); } }).build(app)?;
    menus(app, sys_lang() == "en", "auto")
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
        .invoke_handler(tauri::generate_handler![load, save, open_main, main_tone, show_main, tray_sync, sys_lang, set_lang, quit, open_at_start, bar::bar_hit, bar::bar_place, bar::bar_focus, bar::bar_show, bar::bar_drag, bar::bar_drop])
        .setup(|app| {
            #[cfg(target_os = "macos")] app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            let h = &app.handle().clone();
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
        .build(tauri::generate_context!()).expect("启动失败 / failed to start");
    app.run(|_a, _e| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen { .. } = _e { let _ = _a.emit("menu", "open"); }
        if let tauri::RunEvent::ExitRequested { code: None, api, .. } = _e { api.prevent_exit(); }
    });
}
