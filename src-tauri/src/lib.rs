mod config;
mod llm;
mod templates;
mod updater;

use tauri::{AppHandle, Manager, State, Theme};

use crate::config::{
    config_file_path, load_config_from_path, merged_templates, save_config_to_path, ApiProtocol,
    AppConfig, AppStatePayload, ModelConfig,
};
use crate::llm::{
    fetch_models, run_optimize_stream, test_connection, OptimizeRequest, StreamRegistry,
    TestConnectionResult,
};
use crate::updater::{check_github_updates, open_repo_url, UpdateCheckResult};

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
fn load_app_state(app: AppHandle) -> Result<AppStatePayload, String> {
    let path = config_file_path(&app)?;
    let config = load_config_from_path(&path)?;
    let templates = merged_templates(&config);
    Ok(AppStatePayload {
        config,
        templates,
        config_path: path.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
fn save_config(app: AppHandle, config: AppConfig) -> Result<AppStatePayload, String> {
    let path = config_file_path(&app)?;
    save_config_to_path(&path, &config)?;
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
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .manage(StreamRegistry::default())
        .invoke_handler(tauri::generate_handler![
            load_app_state,
            save_config,
            get_config_path,
            set_window_theme,
            set_window_always_on_top,
            get_app_version,
            open_external_url,
            check_for_updates,
            optimize_prompt_stream,
            cancel_stream,
            test_model_connection,
            fetch_model_list
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
