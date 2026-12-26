use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

pub const MAX_HISTORY_ENTRIES: usize = 100;

static HISTORY_IO_LOCK: Mutex<()> = Mutex::new(());

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub id: String,
    pub created_at: u64,
    pub model_name: String,
    pub model_id: String,
    pub template_name: String,
    pub template_id: String,
    pub raw_prompt: String,
    pub optimized_prompt: String,
    #[serde(default)]
    pub iteration_instruction: Option<String>,
}

pub fn history_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取应用配置目录: {e}"))?;
    Ok(dir.join("history.json"))
}

fn load_unlocked(path: &Path) -> Result<Vec<HistoryEntry>, String> {
    if !path.exists() {
        return Ok(Vec::new());
    }
    let content = fs::read_to_string(path).map_err(|e| format!("读取历史记录失败: {e}"))?;
    if content.trim().is_empty() {
        return Ok(Vec::new());
    }
    serde_json::from_str::<Vec<HistoryEntry>>(&content)
        .map_err(|e| format!("解析历史记录失败: {e}"))
}

fn save_unlocked(path: &Path, entries: &[HistoryEntry]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建配置目录失败: {e}"))?;
    }
    let serialized = serde_json::to_string_pretty(entries)
        .map_err(|e| format!("序列化历史记录失败: {e}"))?;
    let tmp_path = path.with_file_name(format!("history.{}.tmp", uuid::Uuid::new_v4()));
    fs::write(&tmp_path, serialized).map_err(|e| format!("写入临时历史文件失败: {e}"))?;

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
        return Err(format!("保存历史记录失败: {err}"));
    }

    Ok(())
}

pub fn load_history_from_path(path: &Path) -> Result<Vec<HistoryEntry>, String> {
    let _guard = HISTORY_IO_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    load_unlocked(path)
}

pub fn append_history_entry(path: &Path, entry: HistoryEntry) -> Result<Vec<HistoryEntry>, String> {
    let _guard = HISTORY_IO_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut entries = load_unlocked(path).unwrap_or_default();
    entries.retain(|e| e.id != entry.id);
    entries.insert(0, entry);
    if entries.len() > MAX_HISTORY_ENTRIES {
        entries.truncate(MAX_HISTORY_ENTRIES);
    }
    save_unlocked(path, &entries)?;
    Ok(entries)
}

pub fn delete_history_entry_at_path(path: &Path, id: &str) -> Result<Vec<HistoryEntry>, String> {
    let _guard = HISTORY_IO_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut entries = load_unlocked(path).unwrap_or_default();
    entries.retain(|e| e.id != id);
    save_unlocked(path, &entries)?;
    Ok(entries)
}

pub fn clear_history_at_path(path: &Path) -> Result<(), String> {
    let _guard = HISTORY_IO_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    save_unlocked(path, &[])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_entry(id: &str, ts: u64) -> HistoryEntry {
        HistoryEntry {
            id: id.to_string(),
            created_at: ts,
            model_name: "DeepSeek".to_string(),
            model_id: "m1".to_string(),
            template_name: "深度意图猜测".to_string(),
            template_id: "builtin-deep-intent".to_string(),
            raw_prompt: format!("raw-{id}"),
            optimized_prompt: format!("opt-{id}"),
            iteration_instruction: None,
        }
    }

    #[test]
    fn history_append_cap_delete_and_clear() {
        let temp_dir = std::env::temp_dir().join(format!("pol-hist-{}", uuid::Uuid::new_v4()));
        let path = temp_dir.join("history.json");

        for i in 0..(MAX_HISTORY_ENTRIES + 5) {
            let list = append_history_entry(&path, sample_entry(&format!("e{i}"), i as u64))
                .expect("append");
            assert!(list.len() <= MAX_HISTORY_ENTRIES);
        }

        let loaded = load_history_from_path(&path).expect("load");
        assert_eq!(loaded.len(), MAX_HISTORY_ENTRIES);
        assert_eq!(loaded[0].id, format!("e{}", MAX_HISTORY_ENTRIES + 4));

        let after_del =
            delete_history_entry_at_path(&path, &format!("e{}", MAX_HISTORY_ENTRIES + 4))
                .expect("delete");
        assert_eq!(after_del.len(), MAX_HISTORY_ENTRIES - 1);
        assert_eq!(after_del[0].id, format!("e{}", MAX_HISTORY_ENTRIES + 3));

        clear_history_at_path(&path).expect("clear");
        let after_clear = load_history_from_path(&path).expect("load empty");
        assert!(after_clear.is_empty());

        let _ = fs::remove_dir_all(&temp_dir);
    }
}
