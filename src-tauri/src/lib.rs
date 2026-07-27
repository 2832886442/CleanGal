mod bangumi;
#[cfg(test)]
mod bangumi_test;
mod commands;
mod data_store;
mod error;
mod game_launcher;
mod logger;
mod models;
mod path_manager;
mod settings;
mod utils;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, TrayIconBuilder};
use tauri::{Emitter, Manager};

#[cfg(target_os = "windows")]
fn start_f12_listener(app_handle: tauri::AppHandle) {
    use std::ptr;
    use winapi::{
        shared::minwindef::WPARAM,
        um::winuser::{GetAsyncKeyState, RegisterHotKey, UnregisterHotKey, WM_HOTKEY},
    };

    const HOTKEY_ID: i32 = 1001;
    const VK_F12: u32 = 0x7B;

    log::debug!("正在注册 F12 全局热键...");

    let register_success = unsafe { RegisterHotKey(ptr::null_mut(), HOTKEY_ID, 0, VK_F12) != 0 };

    if register_success {
        log::debug!("F12 全局热键注册成功，等待热键触发...");

        std::thread::spawn(move || {
            let mut msg: winapi::um::winuser::MSG = unsafe { std::mem::zeroed() };
            loop {
                let ret =
                    unsafe { winapi::um::winuser::GetMessageW(&mut msg, ptr::null_mut(), 0, 0) };
                if ret <= 0 {
                    log::debug!("热键消息循环退出，ret={}", ret);
                    break;
                }

                if msg.message == WM_HOTKEY && msg.wParam == HOTKEY_ID as WPARAM {
                    log::debug!("F12 热键已触发，开始执行截图");
                    let app_handle_clone = app_handle.clone();
                    tauri::async_runtime::spawn(async move {
                        if let Some(game_id) = crate::game_launcher::get_current_running_game_id() {
                            match commands::capture_screenshot(game_id, app_handle_clone.clone())
                                .await
                            {
                                Ok(path) => {
                                    log::debug!("截图成功，保存路径: {}", path);
                                    let _ = app_handle_clone.emit(
                                        "screenshot-captured",
                                        serde_json::json!({
                                            "path": path,
                                            "success": true
                                        }),
                                    );
                                }
                                Err(e) => {
                                    log::warn!("截图失败: {}", e);
                                    let _ = app_handle_clone.emit(
                                        "screenshot-captured",
                                        serde_json::json!({
                                            "success": false,
                                            "error": e
                                        }),
                                    );
                                }
                            }
                        } else {
                            let _ = app_handle_clone.emit(
                                "screenshot-captured",
                                serde_json::json!({
                                    "success": false,
                                    "error": "未找到运行中的游戏"
                                }),
                            );
                        }
                    });
                }
            }

            log::debug!("正在注销 F12 全局热键...");
            unsafe {
                UnregisterHotKey(ptr::null_mut(), HOTKEY_ID);
            }
            log::debug!("F12 全局热键已注销");
        });
    } else {
        let err = std::io::Error::last_os_error();
        log::warn!("注册 F12 全局热键失败: {}，切换到轮询模式", err);

        std::thread::spawn(move || {
            log::debug!("F12 轮询模式启动，每 100ms 检查一次");
            let mut was_pressed = false;
            loop {
                std::thread::sleep(std::time::Duration::from_millis(100));

                let key_state = unsafe { GetAsyncKeyState(VK_F12 as i32) };
                let is_pressed = (key_state & 0x8000u16 as i16) != 0;

                if is_pressed && !was_pressed {
                    log::debug!("F12 热键已触发（轮询模式），开始执行截图");
                    let app_handle_clone = app_handle.clone();
                    tauri::async_runtime::spawn(async move {
                        if let Some(game_id) = crate::game_launcher::get_current_running_game_id() {
                            match commands::capture_screenshot(game_id, app_handle_clone.clone())
                                .await
                            {
                                Ok(path) => {
                                    log::debug!("截图成功，保存路径: {}", path);
                                    let _ = app_handle_clone.emit(
                                        "screenshot-captured",
                                        serde_json::json!({
                                            "path": path,
                                            "success": true
                                        }),
                                    );
                                }
                                Err(e) => {
                                    log::warn!("截图失败: {}", e);
                                    let _ = app_handle_clone.emit(
                                        "screenshot-captured",
                                        serde_json::json!({
                                            "success": false,
                                            "error": e
                                        }),
                                    );
                                }
                            }
                        } else {
                            let _ = app_handle_clone.emit(
                                "screenshot-captured",
                                serde_json::json!({
                                    "success": false,
                                    "error": "未找到运行中的游戏"
                                }),
                            );
                        }
                    });
                }
                was_pressed = is_pressed;
            }
        });
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    init_logging();

    log::info!("KurisuGal v{} 启动中...", env!("CARGO_PKG_VERSION"));

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::get_games,
            commands::get_game_covers,
            commands::add_game,
            commands::update_game,
            commands::delete_game,
            commands::launch_game,
            commands::scan_folder,
            commands::get_running_games,
            commands::open_file_dialog,
            commands::save_file_dialog,
            commands::save_image_base64,
            commands::copy_cover,
            commands::kill_game,
            commands::backup_data,
            commands::restore_data,
            commands::cleanup_invalid,
            commands::get_settings,
            commands::save_settings,
            commands::set_startup,
            commands::check_startup,
            commands::batch_update_category,
            commands::batch_delete_games,
            commands::get_custom_categories,
            commands::update_custom_categories,
            commands::quick_update_status,
            commands::search_bangumi,
            commands::fetch_bangumi_game,
            commands::download_bangumi_cover,
            commands::add_rank_virtual_game,
            commands::remove_rank_virtual_game,
            commands::get_data_root,
            commands::set_data_root,
            commands::get_data_size_info,
            commands::pick_folder,
            commands::add_screenshot,
            commands::list_screenshots,
            commands::list_screenshots_with_paths,
            commands::list_screenshots_with_thumbs,
            commands::get_screenshot_base64,
            commands::get_screenshot_path,
            commands::get_screenshot_thumb_path,
            commands::delete_screenshot,
            commands::capture_screenshot,
            commands::scan_game_folder,
            commands::toggle_favorite,
            commands::get_home_stats,
            commands::get_logo,
            commands::save_logo,
            commands::get_app_icon,
            commands::get_app_version,
            commands::get_rankings,
            commands::create_ranking,
            commands::update_ranking,
            commands::delete_ranking,
            commands::set_game_rank,
            commands::remove_game_from_rank,
            commands::add_rank_level,
            commands::delete_rank_level,
            commands::clear_rank_level,
            commands::update_rank_level,
            commands::get_ratings,
            commands::create_rating,
            commands::update_rating,
            commands::delete_rating,
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                log::info!("收到关闭请求事件，窗口: {}", window.label());
                let settings = match crate::settings::load_settings() {
                    Ok(s) => s,
                    Err(e) => {
                        log::warn!("读取设置失败，使用默认值: {}", e);
                        crate::models::Settings::default()
                    }
                };

                log::info!("关闭请求，close_action={}", settings.close_action);

                if settings.close_action == "tray" {
                    log::info!("用户选择最小化到托盘");
                    api.prevent_close();
                    window
                        .hide()
                        .unwrap_or_else(|e| log::warn!("隐藏窗口失败: {}", e));
                } else {
                    log::info!("用户选择退出程序，执行退出");
                    window.app_handle().exit(0);
                }
            }
        })
        .setup(|app| {
            let install_dir = std::env::current_exe()
                .ok()
                .and_then(|p| p.parent().map(|p| p.to_path_buf()))
                .unwrap_or_else(|| std::path::PathBuf::from("."));
            crate::path_manager::init_from_config(install_dir);

            if let Err(e) = crate::path_manager::migrate_old_data(&app.handle()) {
                log::warn!("旧数据迁移失败: {}", e);
            }

            #[cfg(target_os = "windows")]
            start_f12_listener(app.handle().clone());

            if let Some(main_window) = app.get_webview_window("main") {
                let main_window_clone2 = main_window.clone();
                let app_handle_clone = app.handle().clone();

                let show_menu_item =
                    MenuItem::with_id(&app_handle_clone, "show", "显示窗口", true, None::<&str>)
                        .unwrap();
                let exit_menu_item =
                    MenuItem::with_id(&app_handle_clone, "exit", "退出程序", true, None::<&str>)
                        .unwrap();

                let menu = Menu::with_items(&app_handle_clone, &[&show_menu_item, &exit_menu_item])
                    .unwrap();

                if let Ok(_tray_icon) = TrayIconBuilder::new()
                    .icon(app_handle_clone.default_window_icon().unwrap().clone())
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(move |_, event| match event.id().as_ref() {
                        "show" => {
                            main_window_clone2
                                .show()
                                .unwrap_or_else(|e| log::warn!("显示窗口失败: {}", e));
                            main_window_clone2
                                .set_focus()
                                .unwrap_or_else(|e| log::warn!("设置窗口焦点失败: {}", e));
                        }
                        "exit" => {
                            std::process::exit(0);
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let tauri::tray::TrayIconEvent::Click {
                            button: MouseButton::Left,
                            ..
                        } = event
                        {
                            log::debug!("托盘图标左键点击");
                            let app = tray.app_handle();
                            if let Some(window) = app.get_webview_window("main") {
                                window
                                    .show()
                                    .unwrap_or_else(|e| log::warn!("显示窗口失败: {}", e));
                                window
                                    .set_focus()
                                    .unwrap_or_else(|e| log::warn!("设置窗口焦点失败: {}", e));
                            }
                        }
                    })
                    .build(&app_handle_clone)
                {
                    log::info!("托盘图标已创建");
                } else {
                    log::warn!("创建托盘图标失败");
                }
            }

            log::info!("KurisuGal v{} 启动完成", env!("CARGO_PKG_VERSION"));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn init_logging() {
    simple_logger::SimpleLogger::new()
        .with_level(log::LevelFilter::Debug)
        .with_utc_timestamps()
        .init()
        .unwrap_or_default();
    #[cfg(debug_assertions)]
    log::set_max_level(log::LevelFilter::Debug);
    #[cfg(not(debug_assertions))]
    log::set_max_level(log::LevelFilter::Info);
}
