mod autostart;
mod config;
mod history;
mod llm;
mod templates;
mod updater;

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State, Theme, WindowEvent};

use crate::autostart::{is_auto_start_enabled, set_auto_start_enabled};
use crate::config::{
    config_file_path, load_config_from_path, merged_templates, save_config_to_path, ApiProtocol,
    AppConfig, AppStatePayload, ModelConfig,
};
use crate::history::{
    append_history_entry, clear_history_at_path, delete_history_entry_at_path, history_file_path,
    load_history_from_path, HistoryEntry,
};
use crate::llm::{
    fetch_models, run_optimize_stream, test_connection, OptimizeRequest, StreamRegistry,
    TestConnectionResult,
};
use crate::updater::{check_github_updates, open_repo_url, UpdateCheckResult};

const MAIN_TRAY_ID: &str = "main-tray";

pub struct RuntimeBehaviorState {
    close_to_tray: AtomicBool,
}

impl RuntimeBehaviorState {
    fn new(close_to_tray: bool) -> Self {
        Self {
            close_to_tray: AtomicBool::new(close_to_tray),
        }
    }

    fn is_tray_mode(&self) -> bool {
        self.close_to_tray.load(Ordering::SeqCst)
    }

    fn set_tray_mode(&self, enabled: bool) {
        self.close_to_tray.store(enabled, Ordering::SeqCst);
    }
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn sync_tray_visibility(app: &AppHandle, visible: bool) {
    if let Some(tray) = app.tray_by_id(MAIN_TRAY_ID) {
        let _ = tray.set_visible(visible);
    }
}

fn apply_close_behavior(app: &AppHandle, state: &RuntimeBehaviorState, behavior: &str) {
    let tray_mode = behavior == "tray";
    state.set_tray_mode(tray_mode);
    sync_tray_visibility(app, tray_mode);
}

#[tauri::command]
fn set_window_theme(window: tauri::WebviewWindow, theme: String) -> Result<(), String> {
    let target = match theme.as_str() {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        _ => None,
    };
    window
        .set_theme(target)
        .map_err(|e| format!("设置窗口主题失败: {e}"))
}

#[tauri::command]
fn set_window_always_on_top(
    window: tauri::WebviewWindow,
    always_on_top: bool,
) -> Result<(), String> {
    window
        .set_always_on_top(always_on_top)
        .map_err(|e| format!("设置窗口置顶失败: {e}"))
}

#[tauri::command]
fn set_auto_start(enabled: bool) -> Result<bool, String> {
    set_auto_start_enabled(enabled)?;
    Ok(is_auto_start_enabled())
}

#[tauri::command]
fn set_close_behavior(
    app: AppHandle,
    behavior_state: State<'_, RuntimeBehaviorState>,
    behavior: String,
) -> Result<(), String> {
    if behavior != "tray" && behavior != "exit" {
        return Err("无效的关闭行为选项".to_string());
    }
    apply_close_behavior(&app, &behavior_state, &behavior);
    Ok(())
}

#[tauri::command]
fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    open_repo_url(&url)
}

#[tauri::command]
async fn check_for_updates() -> Result<UpdateCheckResult, String> {
    check_github_updates().await
}

#[tauri::command]
fn load_app_state(
    app: AppHandle,
    behavior_state: State<'_, RuntimeBehaviorState>,
) -> Result<AppStatePayload, String> {
    let path = config_file_path(&app)?;
    let mut config = load_config_from_path(&path)?;
    config.auto_start = is_auto_start_enabled();
    apply_close_behavior(&app, &behavior_state, &config.close_behavior);
    let templates = merged_templates(&config);
    Ok(AppStatePayload {
        config,
        templates,
        config_path: path.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
fn save_config(
    app: AppHandle,
    behavior_state: State<'_, RuntimeBehaviorState>,
    config: AppConfig,
) -> Result<AppStatePayload, String> {
    let path = config_file_path(&app)?;
    save_config_to_path(&path, &config)?;
    apply_close_behavior(&app, &behavior_state, &config.close_behavior);
    let templates = merged_templates(&config);
    Ok(AppStatePayload {
        config,
        templates,
        config_path: path.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
fn get_config_path(app: AppHandle) -> Result<String, String> {
    let path = config_file_path(&app)?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
fn load_history(app: AppHandle) -> Result<Vec<HistoryEntry>, String> {
    let path = history_file_path(&app)?;
    load_history_from_path(&path)
}

#[tauri::command]
fn add_history_entry(app: AppHandle, entry: HistoryEntry) -> Result<Vec<HistoryEntry>, String> {
    let path = history_file_path(&app)?;
    append_history_entry(&path, entry)
}

#[tauri::command]
fn delete_history_entry(app: AppHandle, id: String) -> Result<Vec<HistoryEntry>, String> {
    let path = history_file_path(&app)?;
    delete_history_entry_at_path(&path, &id)
}

#[tauri::command]
fn clear_history(app: AppHandle) -> Result<(), String> {
    let path = history_file_path(&app)?;
    clear_history_at_path(&path)
}

#[tauri::command]
async fn optimize_prompt_stream(
    app: AppHandle,
    registry: State<'_, StreamRegistry>,
    request: OptimizeRequest,
) -> Result<(), String> {
    run_optimize_stream(app, &registry, request).await
}

#[tauri::command]
fn cancel_stream(registry: State<'_, StreamRegistry>, request_id: String) -> bool {
    registry.cancel(&request_id)
}

#[tauri::command]
async fn test_model_connection(model: ModelConfig) -> Result<TestConnectionResult, String> {
    Ok(test_connection(model).await)
}

#[tauri::command]
async fn fetch_model_list(
    protocol: ApiProtocol,
    base_url: String,
    api_key: String,
) -> Result<Vec<String>, String> {
    fetch_models(protocol, base_url, api_key).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        .manage(StreamRegistry::default())
        .manage(RuntimeBehaviorState::new(false))
        .setup(|app| {
            let handle = app.handle();
            let initial_tray_mode = config_file_path(handle)
                .ok()
                .and_then(|p| load_config_from_path(&p).ok())
                .map(|c| c.close_behavior == "tray")
                .unwrap_or(false);

            app.state::<RuntimeBehaviorState>()
                .set_tray_mode(initial_tray_mode);

            let show_item = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出程序", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::with_id(MAIN_TRAY_ID)
                .tooltip("PromptOptimizerLite")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let tray = tray_builder.build(app)?;
            let _ = tray.set_visible(initial_tray_mode);

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<RuntimeBehaviorState>();
                if state.is_tray_mode() {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            load_app_state,
            save_config,
            get_config_path,
            set_window_theme,
            set_window_always_on_top,
            set_auto_start,
            set_close_behavior,
            get_app_version,
            open_external_url,
            check_for_updates,
            load_history,
            add_history_entry,
            delete_history_entry,
            clear_history,
            optimize_prompt_stream,
            cancel_stream,
            test_model_connection,
            fetch_model_list
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
