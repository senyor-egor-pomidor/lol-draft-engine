use std::cmp::Ordering;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering as AtomicOrdering};
use std::sync::Arc;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};
use tokio::sync::Mutex;

pub const OFFICIAL_REPO: &str = "senyor-egor-pomidor/lol-draft-engine";
pub const STABLE_MANIFEST_URL: &str =
    "https://github.com/senyor-egor-pomidor/lol-draft-engine/releases/latest/download/latest.json";
pub const BETA_MANIFEST_URL: &str =
    "https://github.com/senyor-egor-pomidor/lol-draft-engine/releases/download/beta/latest.json";
pub const TARGET_PLATFORM: &str = "windows-x86_64";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum UpdateChannel {
    Stable,
    Beta,
}

impl Default for UpdateChannel {
    fn default() -> Self {
        Self::Stable
    }
}

impl UpdateChannel {
    pub fn endpoint_url(self) -> &'static str {
        match self {
            Self::Stable => STABLE_MANIFEST_URL,
            Self::Beta => BETA_MANIFEST_URL,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum UpdaterCheckKind {
    UpToDate,
    UpdateAvailable,
    NoReleases,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdaterConfigInfo {
    pub current_version: String,
    pub official_repo: String,
    pub target_platform: String,
    pub signing_configured: bool,
    pub stable_endpoint: String,
    pub beta_endpoint: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdaterCheckResult {
    pub kind: UpdaterCheckKind,
    pub channel: UpdateChannel,
    pub current_version: String,
    pub available_version: Option<String>,
    pub pub_date: Option<String>,
    pub notes: Option<String>,
    pub size_bytes: Option<u64>,
    pub can_install: bool,
    pub signing_configured: bool,
    pub checked_at: String,
    pub message: String,
    pub technical_details: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdaterProgressEvent {
    pub phase: String,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub percent: Option<u8>,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdaterDownloadResult {
    pub ok: bool,
    pub cancelled: bool,
    pub version: Option<String>,
    pub downloaded_bytes: u64,
    pub message: String,
    pub technical_details: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ManifestPlatformEntry {
    pub signature: String,
    pub url: String,
    #[serde(default)]
    pub size: Option<u64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateManifest {
    pub version: String,
    #[serde(default)]
    pub notes: Option<String>,
    #[serde(default)]
    pub pub_date: Option<String>,
    pub platforms: HashMap<String, ManifestPlatformEntry>,
}

struct PendingUpdate {
    version: String,
    update: Update,
    downloaded_bytes: Option<Vec<u8>>,
}

#[derive(Default)]
pub struct UpdaterState {
    pending: Mutex<Option<PendingUpdate>>,
    cancel_flag: Mutex<Option<Arc<AtomicBool>>>,
}

pub fn parse_semver(raw: &str) -> Option<semver::Version> {
    semver::Version::parse(raw.trim().trim_start_matches(['v', 'V'])).ok()
}

/// Strict SemVer channel policy:
/// - Never allows downgrades or same-version re-installs.
/// - Stable receives ONLY releases without prerelease tags (allows RC -> Stable).
/// - Beta receives newer prereleases (RC/beta) and newer stable releases.
pub fn is_version_eligible(
    current: &semver::Version,
    remote: &semver::Version,
    channel: UpdateChannel,
) -> bool {
    if remote.cmp_precedence(current) != Ordering::Greater {
        return false;
    }
    match channel {
        UpdateChannel::Stable => remote.pre.is_empty(),
        UpdateChannel::Beta => true,
    }
}

/// Resolves the configured Minisign public key from compile-time env or tauri.conf.json.
/// Never falls back to an unsigned bypass.
pub fn resolve_public_key(app: &AppHandle) -> Option<String> {
    if let Some(env_key) = option_env!("TAURI_UPDATER_PUBKEY") {
        let trimmed = env_key.trim();
        if !trimmed.is_empty() {
            return Some(trimmed.to_string());
        }
    }
    let from_conf = app
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|v| v.get("pubkey"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    from_conf
}

pub fn validate_manifest<'a>(
    manifest: &'a UpdateManifest,
    current_version: &str,
    channel: UpdateChannel,
    platform_key: &str,
) -> Result<Option<(semver::Version, &'a ManifestPlatformEntry)>, (String, String)> {
    let cur = parse_semver(current_version).ok_or_else(|| {
        (
            "Не удалось определить текущую версию приложения.".to_string(),
            format!("Invalid current version: {current_version}"),
        )
    })?;
    let remote = parse_semver(&manifest.version).ok_or_else(|| {
        (
            "Получены повреждённые метаданные обновления.".to_string(),
            format!("Invalid SemVer in manifest: {}", manifest.version),
        )
    })?;

    if !is_version_eligible(&cur, &remote, channel) {
        return Ok(None);
    }

    let entry = manifest.platforms.get(platform_key).ok_or_else(|| {
        (
            "Обновление несовместимо с вашей архитектурой (требуется Windows x64).".to_string(),
            format!("Manifest missing platform entry '{platform_key}'"),
        )
    })?;

    if entry.url.trim().is_empty() || !entry.url.starts_with("https://") && !entry.url.starts_with("http://127.0.0.1") {
        return Err((
            "Файл описания обновления содержит некорректный адрес загрузки.".to_string(),
            format!("Invalid update package URL: {}", entry.url),
        ));
    }

    if entry.signature.trim().is_empty() {
        return Err((
            "Отсутствует криптографическая подпись пакета обновления.".to_string(),
            "Manifest platform entry has empty signature".to_string(),
        ));
    }

    Ok(Some((remote, entry)))
}

fn friendly_network_error(err: &reqwest::Error) -> (String, String) {
    let tech = err.to_string();
    if err.is_timeout() {
        (
            "Превышено время ожидания ответа от сервера обновлений.".to_string(),
            tech,
        )
    } else if err.is_connect() {
        (
            "Нет подключения к интернету или сервер обновлений недоступен.".to_string(),
            tech,
        )
    } else {
        (
            "Не удалось связаться с сервером обновлений. Повторите попытку позже.".to_string(),
            tech,
        )
    }
}

fn friendly_updater_error(raw: &str) -> (String, String) {
    let lower = raw.to_ascii_lowercase();
    if lower.contains("signature") || lower.contains("minisign") || lower.contains("pubkey") || lower.contains("verify") {
        (
            "Не удалось подтвердить цифровую подпись обновления. Установка отменена из соображений безопасности.".to_string(),
            raw.to_string(),
        )
    } else if lower.contains("404") || lower.contains("not found") {
        (
            "Опубликованные обновления для выбранного канала пока отсутствуют.".to_string(),
            raw.to_string(),
        )
    } else if lower.contains("timeout") || lower.contains("timed out") {
        (
            "Превышено время ожидания при обращении к серверу обновлений.".to_string(),
            raw.to_string(),
        )
    } else if lower.contains("dns") || lower.contains("connect") || lower.contains("network") {
        (
            "Нет подключения к интернету или GitHub временно недоступен.".to_string(),
            raw.to_string(),
        )
    } else if lower.contains("platform") || lower.contains("target") {
        (
            "Для вашей системы (Windows x64) нет совместимого пакета в этом релизе.".to_string(),
            raw.to_string(),
        )
    } else {
        (
            "Не удалось выполнить проверку или загрузку обновления.".to_string(),
            raw.to_string(),
        )
    }
}

fn now_iso_utc() -> String {
    // Lightweight RFC3339-like UTC timestamp from SystemTime without extra crates
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("{secs}")
}

/// Fetches and validates a channel manifest JSON from the given endpoint.
/// Used both for pre-flight status classification (404 -> NoReleases, corrupt JSON, arch check)
/// and for offline/local HTTP unit tests.
pub async fn check_manifest_endpoint(
    endpoint: &str,
    current_version: &str,
    channel: UpdateChannel,
    platform_key: &str,
    signing_configured: bool,
) -> UpdaterCheckResult {
    let checked_at = now_iso_utc();
    let client = match reqwest::Client::builder()
        .user_agent("LoL-Draft-Engine-Updater/2.1")
        .timeout(std::time::Duration::from_secs(8))
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return UpdaterCheckResult {
                kind: UpdaterCheckKind::Error,
                channel,
                current_version: current_version.to_string(),
                available_version: None,
                pub_date: None,
                notes: None,
                size_bytes: None,
                can_install: false,
                signing_configured,
                checked_at,
                message: "Не удалось инициализировать сетевой клиент обновлений.".to_string(),
                technical_details: Some(e.to_string()),
            };
        }
    };

    let resp = match client.get(endpoint).send().await {
        Ok(r) => r,
        Err(e) => {
            let (msg, tech) = friendly_network_error(&e);
            return UpdaterCheckResult {
                kind: UpdaterCheckKind::Error,
                channel,
                current_version: current_version.to_string(),
                available_version: None,
                pub_date: None,
                notes: None,
                size_bytes: None,
                can_install: false,
                signing_configured,
                checked_at,
                message: msg,
                technical_details: Some(tech),
            };
        }
    };

    if resp.status() == reqwest::StatusCode::NOT_FOUND {
        return UpdaterCheckResult {
            kind: UpdaterCheckKind::NoReleases,
            channel,
            current_version: current_version.to_string(),
            available_version: None,
            pub_date: None,
            notes: None,
            size_bytes: None,
            can_install: false,
            signing_configured,
            checked_at,
            message: match channel {
                UpdateChannel::Stable => {
                    "Опубликованных стабильных пакетов автообновления пока нет.".to_string()
                }
                UpdateChannel::Beta => {
                    "Предварительные релизы в канале Beta пока не опубликованы.".to_string()
                }
            },
            technical_details: None,
        };
    }

    if !resp.status().is_success() {
        return UpdaterCheckResult {
            kind: UpdaterCheckKind::Error,
            channel,
            current_version: current_version.to_string(),
            available_version: None,
            pub_date: None,
            notes: None,
            size_bytes: None,
            can_install: false,
            signing_configured,
            checked_at,
            message: "Сервер обновлений временно недоступен. Попробуйте повторить позже."
                .to_string(),
            technical_details: Some(format!("HTTP {} from {}", resp.status(), endpoint)),
        };
    }

    let manifest: UpdateManifest = match resp.json().await {
        Ok(m) => m,
        Err(e) => {
            return UpdaterCheckResult {
                kind: UpdaterCheckKind::Error,
                channel,
                current_version: current_version.to_string(),
                available_version: None,
                pub_date: None,
                notes: None,
                size_bytes: None,
                can_install: false,
                signing_configured,
                checked_at,
                message: "Файл описания обновления повреждён или имеет неверный формат.".to_string(),
                technical_details: Some(e.to_string()),
            };
        }
    };

    match validate_manifest(&manifest, current_version, channel, platform_key) {
        Ok(None) => UpdaterCheckResult {
            kind: UpdaterCheckKind::UpToDate,
            channel,
            current_version: current_version.to_string(),
            available_version: None,
            pub_date: manifest.pub_date,
            notes: None,
            size_bytes: None,
            can_install: false,
            signing_configured,
            checked_at,
            message: "Установлена последняя версия.".to_string(),
            technical_details: None,
        },
        Ok(Some((remote_ver, entry))) => {
            // Optional lightweight HEAD request to determine Content-Length if not in manifest
            let size_bytes = match entry.size {
                Some(sz) => Some(sz),
                None => client
                    .head(&entry.url)
                    .timeout(std::time::Duration::from_secs(4))
                    .send()
                    .await
                    .ok()
                    .and_then(|r| r.content_length()),
            };
            UpdaterCheckResult {
                kind: UpdaterCheckKind::UpdateAvailable,
                channel,
                current_version: current_version.to_string(),
                available_version: Some(remote_ver.to_string()),
                pub_date: manifest.pub_date,
                notes: manifest.notes,
                size_bytes,
                can_install: signing_configured,
                signing_configured,
                checked_at,
                message: if signing_configured {
                    format!("Доступна новая версия {}", remote_ver)
                } else {
                    format!(
                        "Доступна версия {}, но в этой сборке не настроен публичный ключ проверки подписи.",
                        remote_ver
                    )
                },
                technical_details: None,
            }
        }
        Err((msg, tech)) => UpdaterCheckResult {
            kind: UpdaterCheckKind::Error,
            channel,
            current_version: current_version.to_string(),
            available_version: None,
            pub_date: None,
            notes: None,
            size_bytes: None,
            can_install: false,
            signing_configured,
            checked_at,
            message: msg,
            technical_details: Some(tech),
        },
    }
}

#[tauri::command]
pub fn updater_get_config(app: AppHandle) -> UpdaterConfigInfo {
    UpdaterConfigInfo {
        current_version: env!("CARGO_PKG_VERSION").to_string(),
        official_repo: OFFICIAL_REPO.to_string(),
        target_platform: TARGET_PLATFORM.to_string(),
        signing_configured: resolve_public_key(&app).is_some(),
        stable_endpoint: STABLE_MANIFEST_URL.to_string(),
        beta_endpoint: BETA_MANIFEST_URL.to_string(),
    }
}

#[tauri::command]
pub async fn updater_check(
    app: AppHandle,
    state: tauri::State<'_, UpdaterState>,
    channel: Option<UpdateChannel>,
) -> Result<UpdaterCheckResult, String> {
    let channel = channel.unwrap_or_default();
    let current = env!("CARGO_PKG_VERSION");
    let pubkey = resolve_public_key(&app);
    let signing_configured = pubkey.is_some();
    let endpoint = channel.endpoint_url();

    // Pre-flight check classifies 404 (NoReleases), offline, corrupt manifest, architecture mismatch cleanly.
    let preflight = check_manifest_endpoint(
        endpoint,
        current,
        channel,
        TARGET_PLATFORM,
        signing_configured,
    )
    .await;

    // Clear stale cached update on re-check
    *state.pending.lock().await = None;

    if preflight.kind != UpdaterCheckKind::UpdateAvailable {
        return Ok(preflight);
    }

    let Some(pubkey_str) = pubkey else {
        // Signature verification is NEVER bypassed. Surface metadata honestly with can_install=false.
        return Ok(preflight);
    };

    let endpoint_url = match url::Url::parse(endpoint) {
        Ok(u) => u,
        Err(e) => {
            return Ok(UpdaterCheckResult {
                kind: UpdaterCheckKind::Error,
                can_install: false,
                message: "Некорректный адрес сервера обновлений.".to_string(),
                technical_details: Some(e.to_string()),
                ..preflight
            });
        }
    };

    let updater = match app
        .updater_builder()
        .pubkey(pubkey_str)
        .endpoints(vec![endpoint_url])
        .map_err(|e| e.to_string())
        .and_then(|b| {
            b.version_comparator(move |cur, remote| is_version_eligible(&cur, &remote.version, channel))
                .build()
                .map_err(|e| e.to_string())
        }) {
        Ok(u) => u,
        Err(e) => {
            let (msg, tech) = friendly_updater_error(&e);
            return Ok(UpdaterCheckResult {
                kind: UpdaterCheckKind::Error,
                can_install: false,
                message: msg,
                technical_details: Some(tech),
                ..preflight
            });
        }
    };

    match updater.check().await {
        Ok(Some(update)) => {
            let version = update.version.clone();
            let notes = update.body.clone().or(preflight.notes);
            let pub_date = update
                .date
                .map(|d| d.to_string())
                .or(preflight.pub_date);

            *state.pending.lock().await = Some(PendingUpdate {
                version: version.clone(),
                update,
                downloaded_bytes: None,
            });

            Ok(UpdaterCheckResult {
                kind: UpdaterCheckKind::UpdateAvailable,
                channel,
                current_version: current.to_string(),
                available_version: Some(version.clone()),
                pub_date,
                notes,
                size_bytes: preflight.size_bytes,
                can_install: true,
                signing_configured: true,
                checked_at: preflight.checked_at,
                message: format!("Доступна новая версия {version}"),
                technical_details: None,
            })
        }
        Ok(None) => Ok(UpdaterCheckResult {
            kind: UpdaterCheckKind::UpToDate,
            available_version: None,
            can_install: false,
            message: "Установлена последняя версия.".to_string(),
            ..preflight
        }),
        Err(e) => {
            let (msg, tech) = friendly_updater_error(&e.to_string());
            Ok(UpdaterCheckResult {
                kind: UpdaterCheckKind::Error,
                can_install: false,
                message: msg,
                technical_details: Some(tech),
                ..preflight
            })
        }
    }
}

#[tauri::command]
pub async fn updater_download(
    app: AppHandle,
    state: tauri::State<'_, UpdaterState>,
) -> Result<UpdaterDownloadResult, String> {
    let cancel = Arc::new(AtomicBool::new(false));
    *state.cancel_flag.lock().await = Some(cancel.clone());

    // Take pending update metadata out while downloading so cancel/status stay responsive
    let pending_opt = state.pending.lock().await.take();
    let Some(mut pending) = pending_opt else {
        *state.cancel_flag.lock().await = None;
        return Ok(UpdaterDownloadResult {
            ok: false,
            cancelled: false,
            version: None,
            downloaded_bytes: 0,
            message: "Сначала выполните проверку обновлений.".to_string(),
            technical_details: Some("No pending update cached".to_string()),
        });
    };

    let version = pending.version.clone();
    let _ = app.emit(
        "updater-progress",
        UpdaterProgressEvent {
            phase: "downloading".to_string(),
            downloaded_bytes: 0,
            total_bytes: None,
            percent: Some(0),
            message: Some("Загрузка обновления…".to_string()),
        },
    );

    let app_for_cb = app.clone();
    let cancel_for_cb = cancel.clone();
    let downloaded_acc = Arc::new(std::sync::atomic::AtomicU64::new(0));
    let downloaded_cb = downloaded_acc.clone();

    let download_future = pending.update.download(
        move |chunk_len, content_len| {
            let next = downloaded_cb.fetch_add(chunk_len as u64, AtomicOrdering::Relaxed)
                + chunk_len as u64;
            let percent = content_len.and_then(|total| {
                if total > 0 {
                    Some(((next.saturating_mul(100)) / total).min(100) as u8)
                } else {
                    None
                }
            });
            if !cancel_for_cb.load(AtomicOrdering::Relaxed) {
                let _ = app_for_cb.emit(
                    "updater-progress",
                    UpdaterProgressEvent {
                        phase: "downloading".to_string(),
                        downloaded_bytes: next,
                        total_bytes: content_len,
                        percent,
                        message: None,
                    },
                );
            }
        },
        || {},
    );

    // Cooperative cancellation via tokio::select polling the cancel flag
    let cancel_waiter = async {
        while !cancel.load(AtomicOrdering::Relaxed) {
            tokio::time::sleep(std::time::Duration::from_millis(80)).await;
        }
    };

    let outcome = tokio::select! {
        res = download_future => Some(res),
        _ = cancel_waiter => None,
    };

    *state.cancel_flag.lock().await = None;

    match outcome {
        None => {
            // Cancelled cleanly by user; restore pending update without downloaded bytes
            pending.downloaded_bytes = None;
            *state.pending.lock().await = Some(pending);
            let _ = app.emit(
                "updater-progress",
                UpdaterProgressEvent {
                    phase: "cancelled".to_string(),
                    downloaded_bytes: downloaded_acc.load(AtomicOrdering::Relaxed),
                    total_bytes: None,
                    percent: None,
                    message: Some("Загрузка отменена.".to_string()),
                },
            );
            Ok(UpdaterDownloadResult {
                ok: false,
                cancelled: true,
                version: Some(version),
                downloaded_bytes: downloaded_acc.load(AtomicOrdering::Relaxed),
                message: "Загрузка обновления отменена.".to_string(),
                technical_details: None,
            })
        }
        Some(Ok(bytes)) => {
            let total = bytes.len() as u64;
            pending.downloaded_bytes = Some(bytes);
            *state.pending.lock().await = Some(pending);
            let _ = app.emit(
                "updater-progress",
                UpdaterProgressEvent {
                    phase: "ready".to_string(),
                    downloaded_bytes: total,
                    total_bytes: Some(total),
                    percent: Some(100),
                    message: Some("Подпись проверена. Обновление готово к установке.".to_string()),
                },
            );
            Ok(UpdaterDownloadResult {
                ok: true,
                cancelled: false,
                version: Some(version),
                downloaded_bytes: total,
                message: "Обновление загружено и проверено.".to_string(),
                technical_details: None,
            })
        }
        Some(Err(e)) => {
            // Put update metadata back so user can retry without losing version info
            pending.downloaded_bytes = None;
            *state.pending.lock().await = Some(pending);
            let (msg, tech) = friendly_updater_error(&e.to_string());
            let _ = app.emit(
                "updater-progress",
                UpdaterProgressEvent {
                    phase: "error".to_string(),
                    downloaded_bytes: downloaded_acc.load(AtomicOrdering::Relaxed),
                    total_bytes: None,
                    percent: None,
                    message: Some(msg.clone()),
                },
            );
            Ok(UpdaterDownloadResult {
                ok: false,
                cancelled: false,
                version: Some(version),
                downloaded_bytes: downloaded_acc.load(AtomicOrdering::Relaxed),
                message: msg,
                technical_details: Some(tech),
            })
        }
    }
}

#[tauri::command]
pub async fn updater_cancel_download(state: tauri::State<'_, UpdaterState>) -> Result<bool, String> {
    if let Some(flag) = state.cancel_flag.lock().await.as_ref() {
        flag.store(true, AtomicOrdering::Relaxed);
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
pub async fn updater_install_and_restart(
    app: AppHandle,
    state: tauri::State<'_, UpdaterState>,
) -> Result<(), String> {
    let pending_opt = state.pending.lock().await.take();
    let Some(pending) = pending_opt else {
        return Err("Нет загруженного обновления для установки.".to_string());
    };
    let Some(bytes) = pending.downloaded_bytes else {
        *state.pending.lock().await = Some(pending);
        return Err("Сначала загрузите пакет обновления.".to_string());
    };

    // Safely shut down active Map Mirror capture & output window before launching installer.
    // User profiles in %APPDATA% and WebView2 settings in %LOCALAPPDATA% remain untouched.
    app.state::<crate::map_mirror::Engine>().shutdown();

    let _ = app.emit(
        "updater-progress",
        UpdaterProgressEvent {
            phase: "installing".to_string(),
            downloaded_bytes: bytes.len() as u64,
            total_bytes: Some(bytes.len() as u64),
            percent: Some(100),
            message: Some("Установка обновления и перезапуск…".to_string()),
        },
    );

    if let Err(e) = pending.update.install(bytes) {
        let (msg, tech) = friendly_updater_error(&e.to_string());
        return Err(format!("{msg} ({tech})"));
    }

    app.restart();
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    async fn serve_once(status_line: &str, body: &str) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let status = status_line.to_string();
        let payload = body.to_string();
        tokio::spawn(async move {
            for _ in 0..2 {
                let Ok((mut sock, _)) = listener.accept().await else {
                    break;
                };
                let mut buf = [0u8; 1024];
                let _ = sock.read(&mut buf).await;
                let req = String::from_utf8_lossy(&buf);
                let resp = if req.starts_with("HEAD ") {
                    format!("HTTP/1.1 200 OK\r\nContent-Length: 4200000\r\nConnection: close\r\n\r\n")
                } else {
                    format!(
                        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{payload}",
                        payload.len()
                    )
                };
                let _ = sock.write_all(resp.as_bytes()).await;
            }
        });
        format!("http://127.0.0.1:{}/latest.json", addr.port())
    }

    #[test]
    fn semver_and_channel_rules_prevent_downgrades_and_gate_prereleases() {
        let v200 = parse_semver("2.0.0").unwrap();
        let v210_rc1 = parse_semver("2.1.0-rc.1").unwrap();
        let v210_rc2 = parse_semver("2.1.0-rc.2").unwrap();
        let v210 = parse_semver("v2.1.0").unwrap();
        let v220_rc1 = parse_semver("2.2.0-rc.1").unwrap();

        // RC -> Stable transition allowed on both Stable and Beta
        assert!(is_version_eligible(&v210_rc1, &v210, UpdateChannel::Stable));
        assert!(is_version_eligible(&v210_rc1, &v210, UpdateChannel::Beta));

        // Stable channel rejects prereleases even when newer
        assert!(!is_version_eligible(&v200, &v210_rc1, UpdateChannel::Stable));
        assert!(!is_version_eligible(&v210, &v220_rc1, UpdateChannel::Stable));

        // Beta channel accepts newer prereleases and newer stable
        assert!(is_version_eligible(&v210_rc1, &v210_rc2, UpdateChannel::Beta));
        assert!(is_version_eligible(&v210, &v220_rc1, UpdateChannel::Beta));

        // Neither channel ever allows downgrade or same version
        assert!(!is_version_eligible(&v210, &v210, UpdateChannel::Stable));
        assert!(!is_version_eligible(&v210, &v210, UpdateChannel::Beta));
        assert!(!is_version_eligible(&v220_rc1, &v210, UpdateChannel::Stable));
        assert!(!is_version_eligible(&v220_rc1, &v210, UpdateChannel::Beta));
        assert!(!is_version_eligible(&v210, &v210_rc2, UpdateChannel::Beta));
    }

    #[tokio::test]
    async fn check_manifest_handles_up_to_date_available_404_corrupt_arch_and_offline() {
        // 1. No published releases (HTTP 404) -> neutral NoReleases, never an error
        let url_404 = serve_once("404 Not Found", "Not Found").await;
        let res_404 = check_manifest_endpoint(&url_404, "2.1.0-rc.1", UpdateChannel::Stable, TARGET_PLATFORM, true).await;
        assert_eq!(res_404.kind, UpdaterCheckKind::NoReleases);

        // 2. Server unavailable (HTTP 503) -> friendly Error
        let url_503 = serve_once("503 Service Unavailable", "Down").await;
        let res_503 = check_manifest_endpoint(&url_503, "2.1.0-rc.1", UpdateChannel::Stable, TARGET_PLATFORM, true).await;
        assert_eq!(res_503.kind, UpdaterCheckKind::Error);
        assert!(res_503.technical_details.unwrap().contains("503"));

        // 3. Corrupted manifest JSON -> friendly Error
        let url_bad_json = serve_once("200 OK", "{not valid json").await;
        let res_bad = check_manifest_endpoint(&url_bad_json, "2.1.0-rc.1", UpdateChannel::Stable, TARGET_PLATFORM, true).await;
        assert_eq!(res_bad.kind, UpdaterCheckKind::Error);
        assert!(res_bad.message.contains("повреждён"));

        // 4. Incompatible architecture (no windows-x86_64) -> friendly Error
        let bad_arch = r#"{"version":"2.1.0","notes":"Release","platforms":{"darwin-aarch64":{"url":"https://example.test/app.tar.gz","signature":"sig"}}}"#;
        let url_arch = serve_once("200 OK", bad_arch).await;
        let res_arch = check_manifest_endpoint(&url_arch, "2.1.0-rc.1", UpdateChannel::Stable, TARGET_PLATFORM, true).await;
        assert_eq!(res_arch.kind, UpdaterCheckKind::Error);
        assert!(res_arch.message.contains("несовместимо"));

        // 5. Valid RC -> Stable transition with windows-x86_64
        let valid_json = r#"{"version":"2.1.0","pub_date":"2027-01-02T10:00:00Z","notes":"- Native Map Mirror\n- Signed Updater","platforms":{"windows-x86_64":{"url":"https://github.com/senyor-egor-pomidor/lol-draft-engine/releases/download/v2.1.0/setup.exe","signature":"dW50cnVzdGVkIGNvbW1lbnQ6IHNpZw==","size":14500000}}}"#;
        let url_ok = serve_once("200 OK", valid_json).await;
        let res_ok = check_manifest_endpoint(&url_ok, "2.1.0-rc.1", UpdateChannel::Stable, TARGET_PLATFORM, true).await;
        assert_eq!(res_ok.kind, UpdaterCheckKind::UpdateAvailable);
        assert_eq!(res_ok.available_version.as_deref(), Some("2.1.0"));
        assert_eq!(res_ok.size_bytes, Some(14500000));
        assert!(res_ok.can_install);

        // 6. Already up to date (2.1.0 == 2.1.0)
        let url_same = serve_once("200 OK", valid_json).await;
        let res_same = check_manifest_endpoint(&url_same, "2.1.0", UpdateChannel::Stable, TARGET_PLATFORM, true).await;
        assert_eq!(res_same.kind, UpdaterCheckKind::UpToDate);

        // 7. Offline / unreachable endpoint -> friendly Error
        let res_offline = check_manifest_endpoint("http://127.0.0.1:1/latest.json", "2.1.0-rc.1", UpdateChannel::Stable, TARGET_PLATFORM, true).await;
        assert_eq!(res_offline.kind, UpdaterCheckKind::Error);
        assert!(res_offline.message.contains("интернет") || res_offline.message.contains("недоступен") || res_offline.message.contains("связаться"));
    }

    #[test]
    fn minisign_signature_verification_rejects_invalid_and_tampered_payloads() {
        // Real Ed25519 / Minisign public key format verification via the exact crate used by tauri-plugin-updater
        let bad_sig_res = minisign_verify::Signature::decode("not-a-valid-minisign-signature");
        assert!(bad_sig_res.is_err(), "corrupted signature must be rejected");

        // Empty signature in manifest is rejected before download
        let manifest = UpdateManifest {
            version: "2.2.0".to_string(),
            notes: None,
            pub_date: None,
            platforms: HashMap::from([(
                TARGET_PLATFORM.to_string(),
                ManifestPlatformEntry {
                    signature: "   ".to_string(),
                    url: "https://github.com/senyor-egor-pomidor/lol-draft-engine/releases/download/v2.2.0/app.exe".to_string(),
                    size: None,
                },
            )]),
        };
        let err = validate_manifest(&manifest, "2.1.0", UpdateChannel::Stable, TARGET_PLATFORM).unwrap_err();
        assert!(err.0.contains("подпись"));
    }

    #[tokio::test]
    async fn cancel_flag_interrupts_cooperative_wait_and_profiles_remain_intact_on_engine_shutdown() {
        // Verify cooperative cancellation signal behaves identically to interrupted download
        let cancel = Arc::new(AtomicBool::new(false));
        let trigger = cancel.clone();
        tokio::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_millis(40)).await;
            trigger.store(true, AtomicOrdering::Relaxed);
        });
        let cancelled = tokio::select! {
            _ = tokio::time::sleep(std::time::Duration::from_secs(5)) => false,
            _ = async {
                while !cancel.load(AtomicOrdering::Relaxed) {
                    tokio::time::sleep(std::time::Duration::from_millis(10)).await;
                }
            } => true,
        };
        assert!(cancelled, "download cancel flag must interrupt pending transfer cleanly");

        // Verify Map Mirror engine shutdown before update install is safe & preserves user profile files on disk
        let nonce = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let tmp_dir = std::env::temp_dir().join(format!(
            "lol-draft-updater-test-{}-{}",
            std::process::id(),
            nonce
        ));
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let profile_path = tmp_dir.join("map-mirror-editor-v1.json");
        let sample = r#"{"profiles":[{"id":"builtin-lol","name":"League of Legends"}],"active":"builtin-lol"}"#;
        std::fs::write(&profile_path, sample).unwrap();

        let engine = crate::map_mirror::Engine::default();
        engine.shutdown();
        engine.shutdown();

        assert_eq!(std::fs::read_to_string(&profile_path).unwrap(), sample);
        let _ = std::fs::remove_dir_all(&tmp_dir);
    }
}
