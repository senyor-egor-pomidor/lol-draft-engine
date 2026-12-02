use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::os::windows::process::CommandExt;
use std::process::Command;

const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInfo {
    pub has_update: bool,
    pub current_version: String,
    pub latest_version: String,
    pub download_url: Option<String>,
    pub notes: String,
    pub error: Option<String>,
}

fn parse_semver(v: &str) -> (u32, u32, u32) {
    let clean = v.trim().trim_start_matches('v').trim_start_matches('V');
    let mut parts = clean.split('.').map(|s| s.parse::<u32>().unwrap_or(0));
    (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    )
}

pub async fn check_github_release(repo: &str) -> UpdateInfo {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let repo_clean = repo.trim().trim_matches('/');
    if repo_clean.is_empty() || !repo_clean.contains('/') {
        return UpdateInfo {
            has_update: false,
            current_version: current.clone(),
            latest_version: current,
            download_url: None,
            notes: String::new(),
            error: Some("Укажи репозиторий в формате user/repo".to_string()),
        };
    }

    let client = match reqwest::Client::builder()
        .user_agent("LoL-Draft-Engine-Updater")
        .timeout(std::time::Duration::from_millis(5000))
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return UpdateInfo {
                has_update: false,
                current_version: current.clone(),
                latest_version: current,
                download_url: None,
                notes: String::new(),
                error: Some(e.to_string()),
            };
        }
    };

    let url = format!("https://api.github.com/repos/{}/releases/latest", repo_clean);
    let resp = match client.get(&url).send().await {
        Ok(r) if r.status().is_success() => r,
        Ok(r) => {
            return UpdateInfo {
                has_update: false,
                current_version: current.clone(),
                latest_version: current,
                download_url: None,
                notes: String::new(),
                error: Some(format!("GitHub API: {}", r.status())),
            };
        }
        Err(e) => {
            return UpdateInfo {
                has_update: false,
                current_version: current.clone(),
                latest_version: current,
                download_url: None,
                notes: String::new(),
                error: Some(e.to_string()),
            };
        }
    };

    let val: Value = match resp.json().await {
        Ok(v) => v,
        Err(e) => {
            return UpdateInfo {
                has_update: false,
                current_version: current.clone(),
                latest_version: current,
                download_url: None,
                notes: String::new(),
                error: Some(e.to_string()),
            };
        }
    };

    let tag = val
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or(&current)
        .to_string();
    let notes = val
        .get("body")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let mut download_url = None;
    if let Some(assets) = val.get("assets").and_then(|a| a.as_array()) {
        for a in assets {
            let name = a.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let dl = a.get("browser_download_url").and_then(|v| v.as_str());
            if name.ends_with(".exe") {
                download_url = dl.map(|s| s.to_string());
                if name.eq_ignore_ascii_case("lol-draft-engine.exe") {
                    break;
                }
            }
        }
    }

    let cur_v = parse_semver(&current);
    let lat_v = parse_semver(&tag);
    let has_update = lat_v > cur_v && download_url.is_some();

    UpdateInfo {
        has_update,
        current_version: current,
        latest_version: tag,
        download_url,
        notes,
        error: None,
    }
}

pub async fn download_and_replace(download_url: &str) -> Result<(), String> {
    let client = reqwest::Client::builder()
        .user_agent("LoL-Draft-Engine-Updater")
        .timeout(std::time::Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;

    let bytes = client
        .get(download_url)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .bytes()
        .await
        .map_err(|e| e.to_string())?;

    let current_exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let temp_dir = std::env::temp_dir();
    let new_exe = temp_dir.join("lol-draft-engine-update.exe");
    fs::write(&new_exe, &bytes).map_err(|e| e.to_string())?;

    let script = format!(
        "Start-Sleep -Seconds 2; Copy-Item -Force '{}' '{}'; Start-Process '{}'",
        new_exe.display(),
        current_exe.display(),
        current_exe.display()
    );

    Command::new("powershell")
        .creation_flags(CREATE_NO_WINDOW)
        .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", &script])
        .spawn()
        .map_err(|e| e.to_string())?;

    Ok(())
}
