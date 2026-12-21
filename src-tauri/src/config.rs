use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::templates::{builtin_templates, PromptTemplate};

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
    #[serde(default = "default_enabled")]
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

fn default_enabled() -> bool {
    true
}

fn default_timeout_secs() -> u64 {
    60
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    #[serde(default = "default_version")]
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
    #[serde(default = "default_record_history")]
    pub record_history: bool,
    #[serde(default)]
    pub auto_start: bool,
    #[serde(default = "default_close_behavior")]
    pub close_behavior: String,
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

fn default_version() -> u32 {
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

fn default_record_history() -> bool {
    true
}

fn default_close_behavior() -> String {
    "exit".to_string()
}

fn default_template_id() -> Option<String> {
    Some("builtin-intent-polish".to_string())
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            version: default_version(),
            theme: default_theme(),
            font_size: default_font_size(),
            glass_style: default_glass_style(),
            always_on_top: false,
            auto_copy: false,
            submit_shortcut: default_submit_shortcut(),
            default_render_mode: default_render_mode(),
            record_history: default_record_history(),
            auto_start: false,
            close_behavior: default_close_behavior(),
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
    pub config_path: String,
}

pub fn config_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取应用配置目录: {e}"))?;
    Ok(dir.join("config.json"))
}

pub fn load_config_from_path(path: &Path) -> Result<AppConfig, String> {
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
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建配置目录失败: {e}"))?;
    }
    let mut normalized = config.clone();
    normalized.version = 1;
    for tpl in &mut normalized.custom_templates {
        tpl.builtin = false;
    }

    let serialized = serde_json::to_string_pretty(&normalized)
        .map_err(|e| format!("序列化配置失败: {e}"))?;
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, serialized).map_err(|e| format!("写入临时配置文件失败: {e}"))?;
    fs::rename(&tmp_path, path).map_err(|e| format!("保存配置文件失败: {e}"))?;
    Ok(())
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
        assert_eq!(loaded.theme, "dark");
        assert_eq!(loaded.font_size, "lg");
        assert_eq!(loaded.glass_style, "clear");
        assert!(loaded.always_on_top);
        assert_eq!(loaded.models.len(), 1);
        assert_eq!(loaded.models[0].model, "deepseek-chat");
        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn backwards_compatible_with_v1_minimal_json() {
        let legacy_json = r#"{
            "version": 1,
            "theme": "dark",
            "defaultModelId": "m1",
            "defaultTemplateId": "builtin-concise",
            "models": [],
            "customTemplates": []
        }"#;
        let parsed: AppConfig = serde_json::from_str(legacy_json).expect("legacy parse");
        assert_eq!(parsed.theme, "dark");
        assert_eq!(parsed.font_size, "md");
        assert_eq!(parsed.glass_style, "standard");
        assert!(!parsed.always_on_top);
        assert!(!parsed.auto_copy);
        assert_eq!(parsed.submit_shortcut, "ctrl_enter");
        assert_eq!(parsed.default_render_mode, "markdown");
        assert!(parsed.record_history);
        assert!(!parsed.auto_start);
        assert_eq!(parsed.close_behavior, "exit");
        assert!(!parsed.onboarding_completed);
        assert_eq!(
            AppConfig::default().default_template_id.as_deref(),
            Some("builtin-intent-polish")
        );
    }
}
