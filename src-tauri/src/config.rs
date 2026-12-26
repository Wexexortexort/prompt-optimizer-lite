use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::templates::{builtin_templates, PromptTemplate, DEFAULT_TEMPLATE_ID};

pub const CURRENT_CONFIG_VERSION: u32 = 2;
pub const DEFAULT_GLOBAL_SHORTCUT: &str = "Ctrl+Alt+P";

static CONFIG_IO_LOCK: Mutex<()> = Mutex::new(());

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ApiProtocol {
    Openai,
    Anthropic,
    Gemini,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelConfig {
    pub id: String,
    pub name: String,
    pub protocol: ApiProtocol,
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub temperature: Option<f64>,
    #[serde(default)]
    pub top_p: Option<f64>,
    #[serde(default)]
    pub max_tokens: Option<u32>,
    #[serde(default = "default_timeout_secs")]
    pub timeout_secs: u64,
    #[serde(default)]
    pub extra_params: Option<serde_json::Value>,
}

fn default_true() -> bool {
    true
}

fn default_timeout_secs() -> u64 {
    60
}

fn legacy_version() -> u32 {
    1
}

fn default_theme() -> String {
    "system".to_string()
}

fn default_font_size() -> String {
    "md".to_string()
}

fn default_glass_style() -> String {
    "standard".to_string()
}

fn default_submit_shortcut() -> String {
    "ctrl_enter".to_string()
}

fn default_render_mode() -> String {
    "markdown".to_string()
}

fn default_close_behavior() -> String {
    "exit".to_string()
}

fn default_global_shortcut() -> Option<String> {
    Some(DEFAULT_GLOBAL_SHORTCUT.to_string())
}

fn default_template_id() -> Option<String> {
    Some(DEFAULT_TEMPLATE_ID.to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    #[serde(default = "legacy_version")]
    pub version: u32,
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_font_size")]
    pub font_size: String,
    #[serde(default = "default_glass_style")]
    pub glass_style: String,
    #[serde(default)]
    pub always_on_top: bool,
    #[serde(default)]
    pub auto_copy: bool,
    #[serde(default = "default_submit_shortcut")]
    pub submit_shortcut: String,
    #[serde(default = "default_render_mode")]
    pub default_render_mode: String,
    #[serde(default = "default_true")]
    pub record_history: bool,
    #[serde(default)]
    pub auto_start: bool,
    #[serde(default = "default_true")]
    pub auto_start_minimized: bool,
    #[serde(default = "default_close_behavior")]
    pub close_behavior: String,
    #[serde(default = "default_global_shortcut")]
    pub global_shortcut: Option<String>,
    #[serde(default)]
    pub window_width: Option<u32>,
    #[serde(default)]
    pub window_height: Option<u32>,
    #[serde(default)]
    pub onboarding_completed: bool,
    #[serde(default)]
    pub default_model_id: Option<String>,
    #[serde(default = "default_template_id")]
    pub default_template_id: Option<String>,
    #[serde(default)]
    pub models: Vec<ModelConfig>,
    #[serde(default)]
    pub custom_templates: Vec<PromptTemplate>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            version: CURRENT_CONFIG_VERSION,
            theme: default_theme(),
            font_size: default_font_size(),
            glass_style: default_glass_style(),
            always_on_top: false,
            auto_copy: false,
            submit_shortcut: default_submit_shortcut(),
            default_render_mode: default_render_mode(),
            record_history: true,
            auto_start: false,
            auto_start_minimized: true,
            close_behavior: default_close_behavior(),
            global_shortcut: default_global_shortcut(),
            window_width: None,
            window_height: None,
            onboarding_completed: false,
            default_model_id: None,
            default_template_id: default_template_id(),
            models: Vec::new(),
            custom_templates: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatePayload {
    pub config: AppConfig,
    pub templates: Vec<PromptTemplate>,
    pub default_builtin_template_id: String,
    pub config_path: String,
}

pub fn config_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取应用配置目录: {e}"))?;
    Ok(dir.join("config.json"))
}

pub fn merged_templates(config: &AppConfig) -> Vec<PromptTemplate> {
    let mut all = builtin_templates();
    for tpl in &config.custom_templates {
        let mut item = tpl.clone();
        item.builtin = false;
        all.push(item);
    }
    all
}

/// Runs one-time schema migrations and heals dangling template IDs.
/// Returns true if the config was modified and should be persisted.
pub fn migrate_and_sanitize_config(config: &mut AppConfig) -> bool {
    let mut changed = false;

    if config.version < CURRENT_CONFIG_VERSION {
        let builtins = builtin_templates();
        let deep_intent_prompt = builtins
            .iter()
            .find(|t| t.id == DEFAULT_TEMPLATE_ID)
            .map(|t| t.system_prompt.trim().to_string())
            .unwrap_or_default();

        // Remove exact duplicate manual "深度意图猜测" copy so user won't see two identical pills
        let mut removed_ids = HashSet::new();
        config.custom_templates.retain(|tpl| {
            let is_exact_dup = tpl.name.trim() == "深度意图猜测"
                && tpl.system_prompt.trim() == deep_intent_prompt;
            if is_exact_dup {
                removed_ids.insert(tpl.id.clone());
                false
            } else {
                true
            }
        });

        let should_promote_default = match config.default_template_id.as_deref() {
            None | Some("builtin-intent-polish") | Some("builtin-general") | Some("builtin-concise") => {
                true
            }
            Some(id) => removed_ids.contains(id),
        };
        if should_promote_default {
            config.default_template_id = Some(DEFAULT_TEMPLATE_ID.to_string());
        }

        config.version = CURRENT_CONFIG_VERSION;
        changed = true;
    }

    // Always heal dangling default_template_id (e.g. deleted template or removed built-in)
    let valid_ids: HashSet<String> = merged_templates(config)
        .into_iter()
        .map(|t| t.id)
        .collect();
    if config
        .default_template_id
        .as_deref()
        .map(|id| !valid_ids.contains(id))
        .unwrap_or(true)
    {
        config.default_template_id = Some(DEFAULT_TEMPLATE_ID.to_string());
        changed = true;
    }

    changed
}

pub fn load_config_from_path(path: &Path) -> Result<AppConfig, String> {
    let _guard = CONFIG_IO_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    if !path.exists() {
        return Ok(AppConfig::default());
    }
    let content = fs::read_to_string(path).map_err(|e| format!("读取配置文件失败: {e}"))?;
    if content.trim().is_empty() {
        return Ok(AppConfig::default());
    }
    serde_json::from_str::<AppConfig>(&content).map_err(|e| format!("解析配置文件失败: {e}"))
}

pub fn save_config_to_path(path: &Path, config: &AppConfig) -> Result<(), String> {
    let _guard = CONFIG_IO_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建配置目录失败: {e}"))?;
    }
    let mut normalized = config.clone();
    normalized.version = CURRENT_CONFIG_VERSION;
    for tpl in &mut normalized.custom_templates {
        tpl.builtin = false;
    }

    let serialized = serde_json::to_string_pretty(&normalized)
        .map_err(|e| format!("序列化配置失败: {e}"))?;
    let tmp_path = path.with_file_name(format!("config.{}.tmp", uuid::Uuid::new_v4()));
    fs::write(&tmp_path, serialized).map_err(|e| format!("写入临时配置文件失败: {e}"))?;

    let mut last_err = None;
    for attempt in 0..3 {
        match fs::rename(&tmp_path, path) {
            Ok(()) => {
                last_err = None;
                break;
            }
            Err(e) => {
                last_err = Some(e);
                if attempt < 2 {
                    thread::sleep(Duration::from_millis(15));
                }
            }
        }
    }

    if let Some(err) = last_err {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("保存配置文件失败: {err}"));
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_config_atomic_save_and_load() {
        let temp_dir = std::env::temp_dir().join(format!("pol-test-{}", uuid::Uuid::new_v4()));
        let path = temp_dir.join("config.json");
        let cfg = AppConfig {
            theme: "dark".to_string(),
            font_size: "lg".to_string(),
            glass_style: "clear".to_string(),
            always_on_top: true,
            global_shortcut: Some("Ctrl+Shift+O".to_string()),
            window_width: Some(900),
            window_height: Some(460),
            default_model_id: Some("m1".to_string()),
            models: vec![ModelConfig {
                id: "m1".to_string(),
                name: "DeepSeek".to_string(),
                protocol: ApiProtocol::Openai,
                base_url: "https://api.deepseek.com/v1".to_string(),
                api_key: "sk-test".to_string(),
                model: "deepseek-chat".to_string(),
                enabled: true,
                temperature: Some(0.7),
                top_p: None,
                max_tokens: Some(2048),
                timeout_secs: 60,
                extra_params: None,
            }],
            ..Default::default()
        };
        save_config_to_path(&path, &cfg).expect("save config");
        let loaded = load_config_from_path(&path).expect("load config");
        assert_eq!(loaded.version, CURRENT_CONFIG_VERSION);
        assert_eq!(loaded.theme, "dark");
        assert_eq!(loaded.font_size, "lg");
        assert_eq!(loaded.global_shortcut.as_deref(), Some("Ctrl+Shift+O"));
        assert_eq!(loaded.window_width, Some(900));
        assert_eq!(loaded.window_height, Some(460));
        assert!(loaded.always_on_top);
        assert_eq!(loaded.models.len(), 1);
        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn v1_migration_upgrades_default_and_deduplicates_exact_copy() {
        let builtin_deep = builtin_templates()
            .into_iter()
            .find(|t| t.id == DEFAULT_TEMPLATE_ID)
            .unwrap();

        let mut cfg = AppConfig {
            version: 1,
            default_template_id: Some("builtin-intent-polish".to_string()),
            custom_templates: vec![
                PromptTemplate {
                    id: "custom-dup".to_string(),
                    name: "深度意图猜测".to_string(),
                    description: "dup".to_string(),
                    system_prompt: builtin_deep.system_prompt.clone(),
                    user_wrapper: builtin_deep.user_wrapper.clone(),
                    builtin: false,
                },
                PromptTemplate {
                    id: "custom-keep".to_string(),
                    name: "我的专属模板".to_string(),
                    description: "keep".to_string(),
                    system_prompt: "custom prompt".to_string(),
                    user_wrapper: "{{prompt}}".to_string(),
                    builtin: false,
                },
            ],
            ..Default::default()
        };

        assert!(migrate_and_sanitize_config(&mut cfg));
        assert_eq!(cfg.version, CURRENT_CONFIG_VERSION);
        assert_eq!(cfg.default_template_id.as_deref(), Some(DEFAULT_TEMPLATE_ID));
        assert_eq!(cfg.custom_templates.len(), 1);
        assert_eq!(cfg.custom_templates[0].id, "custom-keep");

        // Second pass should be a no-op
        assert!(!migrate_and_sanitize_config(&mut cfg));
    }

    #[test]
    fn dangling_default_template_heals_automatically() {
        let mut cfg = AppConfig {
            version: CURRENT_CONFIG_VERSION,
            default_template_id: Some("builtin-concise".to_string()),
            ..Default::default()
        };
        assert!(migrate_and_sanitize_config(&mut cfg));
        assert_eq!(cfg.default_template_id.as_deref(), Some(DEFAULT_TEMPLATE_ID));
    }

    #[test]
    fn backwards_compatible_with_v1_minimal_json() {
        let legacy_json = r#"{
            "theme": "dark",
            "defaultModelId": "m1",
            "defaultTemplateId": "builtin-concise",
            "models": [],
            "customTemplates": []
        }"#;
        let mut parsed: AppConfig = serde_json::from_str(legacy_json).expect("legacy parse");
        assert_eq!(parsed.version, 1);
        assert_eq!(parsed.font_size, "md");
        assert!(parsed.record_history);
        assert!(!parsed.auto_start);
        assert!(parsed.auto_start_minimized);
        assert_eq!(parsed.global_shortcut.as_deref(), Some(DEFAULT_GLOBAL_SHORTCUT));
        assert_eq!(parsed.close_behavior, "exit");
        assert!(migrate_and_sanitize_config(&mut parsed));
        assert_eq!(parsed.version, CURRENT_CONFIG_VERSION);
        assert_eq!(parsed.default_template_id.as_deref(), Some(DEFAULT_TEMPLATE_ID));
    }
}
