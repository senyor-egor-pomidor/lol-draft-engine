use serde::{Deserialize, Serialize};
use serde_json::Value;
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInfo {
    pub has_update: bool,
    pub current_version: String,
    pub latest_version: String,
    pub download_url: Option<String>,
    pub notes: String,
    pub error: Option<String>,
}

fn parse_semver(v: &str) -> Option<semver::Version> {
    semver::Version::parse(v.trim().trim_start_matches(['v', 'V'])).ok()
}

#[test]
fn stable_release_follows_rc() {
    assert!(parse_semver("v2.1.0") > parse_semver("2.1.0-rc.1"));
    assert!(parse_semver("2.1.0-rc.1") > parse_semver("2.0.0"));
    assert!(parse_semver("unknown").is_none());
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

    let url = format!(
        "https://api.github.com/repos/{}/releases/latest",
        repo_clean
    );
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
            let lower = name.to_ascii_lowercase();
            if lower.ends_with(".exe") || lower.ends_with(".msi") || lower.ends_with(".exe.zip") {
                download_url = dl.map(|s| s.to_string());
                if name.eq_ignore_ascii_case("lol-draft-engine.exe") {
                    break;
                }
            }
        }
    }

    let cur_v = parse_semver(&current);
    let lat_v = parse_semver(&tag);
    let has_update = lat_v
        .zip(cur_v)
        .is_some_and(|(latest, current)| latest.cmp_precedence(&current).is_gt())
        && download_url.is_some();

    UpdateInfo {
        has_update,
        current_version: current,
        latest_version: tag,
        download_url,
        notes,
        error: None,
    }
}
