use std::time::Duration;

use serde::{Deserialize, Serialize};

pub const REPO_URL: &str = "https://github.com/Wexexortexort/prompt-optimizer-lite";
pub const RELEASES_PAGE_URL: &str =
    "https://github.com/Wexexortexort/prompt-optimizer-lite/releases";
const RELEASES_API_URL: &str =
    "https://api.github.com/repos/Wexexortexort/prompt-optimizer-lite/releases/latest";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: Option<String>,
    pub has_update: bool,
    pub release_url: String,
    pub release_notes: Option<String>,
    pub message: String,
}

#[derive(Debug, Deserialize)]
struct GithubReleaseResponse {
    tag_name: String,
    html_url: String,
    body: Option<String>,
}

fn parse_semver(raw: &str) -> Option<(u64, u64, u64)> {
    let clean = raw.trim().trim_start_matches(['v', 'V']);
    let core = clean.split('-').next()?.trim();
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    Some((major, minor, patch))
}

pub fn is_newer_version(current: &str, latest: &str) -> bool {
    match (parse_semver(current), parse_semver(latest)) {
        (Some(cur), Some(lat)) => lat > cur,
        _ => false,
    }
}

pub fn open_repo_url(url: &str) -> Result<(), String> {
    if !url.starts_with(REPO_URL) {
        return Err("仅允许打开本项目的 GitHub 仓库链接".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        std::process::Command::new("cmd")
            .args(["/C", "start", "", url])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("无法打开浏览器: {e}"))?;
        Ok(())
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = url;
        Err("当前仅支持在 Windows 桌面端打开外部链接".to_string())
    }
}

pub async fn check_github_updates() -> Result<UpdateCheckResult, String> {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .connect_timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| format!("初始化网络客户端失败: {e}"))?;

    let resp = client
        .get(RELEASES_API_URL)
        .header("User-Agent", format!("PromptOptimizerLite/{current}"))
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("检查更新失败，请检查网络连接: {e}"))?;

    let status = resp.status();
    if status == reqwest::StatusCode::NOT_FOUND {
        return Ok(UpdateCheckResult {
            current_version: current.clone(),
            latest_version: None,
            has_update: false,
            release_url: RELEASES_PAGE_URL.to_string(),
            release_notes: None,
            message: format!("当前已是本地版本 v{current}，GitHub 暂未发布正式 Release"),
        });
    }

    if !status.is_success() {
        return Err(format!("GitHub API 返回状态码 {status}"));
    }

    let release: GithubReleaseResponse = resp
        .json()
        .await
        .map_err(|e| format!("解析版本信息失败: {e}"))?;

    let latest_clean = release.tag_name.trim().trim_start_matches(['v', 'V']).to_string();
    let has_update = is_newer_version(&current, &release.tag_name);
    let message = if has_update {
        format!("发现新版本 v{latest_clean}（当前 v{current}）")
    } else {
        format!("当前已是最新版本 v{current}")
    };

    let notes = release
        .body
        .map(|b| b.chars().take(400).collect::<String>())
        .filter(|s| !s.trim().is_empty());

    Ok(UpdateCheckResult {
        current_version: current,
        latest_version: Some(latest_clean),
        has_update,
        release_url: release.html_url,
        release_notes: notes,
        message,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn semver_comparison_handles_v_prefix_and_prerelease() {
        assert!(is_newer_version("0.1.0", "v0.1.1"));
        assert!(is_newer_version("0.1.0", "v0.2.0"));
        assert!(is_newer_version("0.1.0", "1.0.0"));
        assert!(!is_newer_version("0.1.0", "v0.1.0"));
        assert!(!is_newer_version("0.2.0", "v0.1.9"));
        assert!(!is_newer_version("0.1.0", "invalid-tag"));
    }
}
