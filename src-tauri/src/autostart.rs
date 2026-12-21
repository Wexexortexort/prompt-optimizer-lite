#[cfg(windows)]
const RUN_KEY_PATH: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
#[cfg(windows)]
const VALUE_NAME: &str = "PromptOptimizerLite";

#[cfg(windows)]
pub fn is_auto_start_enabled() -> bool {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ};
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let Ok(key) = hkcu.open_subkey_with_flags(RUN_KEY_PATH, KEY_READ) else {
        return false;
    };
    key.get_value::<String, _>(VALUE_NAME)
        .map(|v| !v.trim().is_empty())
        .unwrap_or(false)
}

#[cfg(windows)]
pub fn set_auto_start_enabled(enabled: bool) -> Result<(), String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (key, _) = hkcu
        .create_subkey(RUN_KEY_PATH)
        .map_err(|e| format!("无法访问开机自启注册表项: {e}"))?;

    if enabled {
        let exe_path =
            std::env::current_exe().map_err(|e| format!("无法获取当前程序路径: {e}"))?;
        let quoted = format!("\"{}\"", exe_path.to_string_lossy());
        key.set_value(VALUE_NAME, &quoted)
            .map_err(|e| format!("写入开机自启注册表失败: {e}"))?;
    } else {
        let _ = key.delete_value(VALUE_NAME);
    }

    Ok(())
}

#[cfg(not(windows))]
pub fn is_auto_start_enabled() -> bool {
    false
}

#[cfg(not(windows))]
pub fn set_auto_start_enabled(_enabled: bool) -> Result<(), String> {
    Ok(())
}
