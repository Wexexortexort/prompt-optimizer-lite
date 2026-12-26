use std::path::Path;

#[cfg(windows)]
const RUN_KEY_PATH: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
#[cfg(windows)]
const VALUE_NAME: &str = "PromptOptimizerLite";

pub fn format_run_value(exe_path: &Path, minimized: bool) -> String {
    let base = format!("\"{}\"", exe_path.to_string_lossy());
    if minimized {
        format!("{base} --minimized")
    } else {
        base
    }
}

pub fn extract_exe_from_run_value(raw: &str) -> &str {
    let trimmed = raw.trim();
    if let Some(rest) = trimmed.strip_prefix('"') {
        if let Some(end) = rest.find('"') {
            return &rest[..end];
        }
    }
    trimmed.split_whitespace().next().unwrap_or(trimmed)
}

#[cfg(windows)]
pub fn is_auto_start_enabled() -> bool {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ};
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let Ok(key) = hkcu.open_subkey_with_flags(RUN_KEY_PATH, KEY_READ) else {
        return false;
    };
    let Ok(raw) = key.get_value::<String, _>(VALUE_NAME) else {
        return false;
    };
    let Ok(current) = std::env::current_exe() else {
        return !raw.trim().is_empty();
    };
    let registered_exe = extract_exe_from_run_value(&raw);
    registered_exe.eq_ignore_ascii_case(&current.to_string_lossy())
}

#[cfg(windows)]
pub fn set_auto_start_enabled(enabled: bool, minimized: bool) -> Result<(), String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (key, _) = hkcu
        .create_subkey(RUN_KEY_PATH)
        .map_err(|e| format!("无法访问开机自启注册表项: {e}"))?;

    if enabled {
        let exe_path =
            std::env::current_exe().map_err(|e| format!("无法获取当前程序路径: {e}"))?;
        let cmd = format_run_value(&exe_path, minimized);
        key.set_value(VALUE_NAME, &cmd)
            .map_err(|e| format!("写入开机自启注册表失败: {e}"))?;
    } else {
        let _ = key.delete_value(VALUE_NAME);
    }

    Ok(())
}

/// If an auto-start entry already exists in HKCU Run, refresh its executable path
/// and --minimized flag to match the running binary.
#[cfg(windows)]
pub fn sync_auto_start_path_if_present(minimized: bool) -> bool {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ};
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let exists = hkcu
        .open_subkey_with_flags(RUN_KEY_PATH, KEY_READ)
        .and_then(|k| k.get_value::<String, _>(VALUE_NAME))
        .map(|v| !v.trim().is_empty())
        .unwrap_or(false);

    if exists {
        let _ = set_auto_start_enabled(true, minimized);
        true
    } else {
        false
    }
}

#[cfg(not(windows))]
pub fn is_auto_start_enabled() -> bool {
    false
}

#[cfg(not(windows))]
pub fn set_auto_start_enabled(_enabled: bool, _minimized: bool) -> Result<(), String> {
    Ok(())
}

#[cfg(not(windows))]
pub fn sync_auto_start_path_if_present(_minimized: bool) -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn format_and_extract_run_value_handles_spaces_and_flag() {
        let p = Path::new(r"C:\Program Files\PromptOptimizerLite\prompt-optimizer-lite.exe");
        let with_flag = format_run_value(p, true);
        assert_eq!(
            with_flag,
            r#""C:\Program Files\PromptOptimizerLite\prompt-optimizer-lite.exe" --minimized"#
        );
        assert_eq!(
            extract_exe_from_run_value(&with_flag),
            r"C:\Program Files\PromptOptimizerLite\prompt-optimizer-lite.exe"
        );

        let without_flag = format_run_value(p, false);
        assert_eq!(
            without_flag,
            r#""C:\Program Files\PromptOptimizerLite\prompt-optimizer-lite.exe""#
        );
        assert_eq!(
            extract_exe_from_run_value(&without_flag),
            r"C:\Program Files\PromptOptimizerLite\prompt-optimizer-lite.exe"
        );
    }
}
