use base64::{engine::general_purpose, Engine as _};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::os::windows::process::CommandExt;
use std::process::Command;

const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TeamSlot {
    pub cell_id: i64,
    pub champion_id: i64,
    pub champion_pick_intent: i64,
    pub assigned_position: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChampSelectData {
    pub timer_phase: String,
    pub is_ban_phase: bool,
    pub is_my_turn: bool,
    pub my_action_type: String,
    pub time_left_ms: i64,
    pub local_player_cell_id: i64,
    pub my_team: Vec<TeamSlot>,
    pub their_team: Vec<TeamSlot>,
    pub my_bans: Vec<i64>,
    pub their_bans: Vec<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LcuSnapshot {
    pub connected: bool,
    pub summoner_name: Option<String>,
    pub gameflow_phase: String,
    pub top_mastery_ids: Vec<i64>,
    pub champ_select: Option<ChampSelectData>,
}

pub(crate) struct LcuCreds {
    pub(crate) port: String,
    pub(crate) token: String,
}

pub(crate) fn find_lcu_credentials() -> Option<LcuCreds> {
    let candidate_paths = [
        r"C:\Riot Games\League of Legends\lockfile",
        r"D:\Riot Games\League of Legends\lockfile",
        r"E:\Riot Games\League of Legends\lockfile",
        r"F:\Riot Games\League of Legends\lockfile",
    ];

    for path in candidate_paths {
        if let Ok(content) = fs::read_to_string(path) {
            let parts: Vec<&str> = content.trim().split(':').collect();
            if parts.len() >= 5 {
                return Some(LcuCreds {
                    port: parts[2].to_string(),
                    token: parts[3].to_string(),
                });
            }
        }
    }

    let output = Command::new("powershell")
        .creation_flags(CREATE_NO_WINDOW)
        .args([
            "-NoProfile",
            "-Command",
            "Get-CimInstance Win32_Process -Filter \"name='LeagueClientUx.exe'\" | Select-Object -ExpandProperty CommandLine",
        ])
        .output()
        .ok()?;

    let cmdline = String::from_utf8_lossy(&output.stdout);
    let mut port = None;
    let mut token = None;

    for part in cmdline.split_whitespace() {
        let cleaned = part.trim_matches('"');
        if let Some(val) = cleaned.strip_prefix("--app-port=") {
            port = Some(val.to_string());
        } else if let Some(val) = cleaned.strip_prefix("--remoting-auth-token=") {
            token = Some(val.to_string());
        }
    }

    match (port, token) {
        (Some(p), Some(t)) => Some(LcuCreds { port: p, token: t }),
        _ => None,
    }
}

fn parse_slots(arr: Option<&Vec<Value>>) -> Vec<TeamSlot> {
    let Some(items) = arr else {
        return Vec::new();
    };
    items
        .iter()
        .map(|item| TeamSlot {
            cell_id: item.get("cellId").and_then(|v| v.as_i64()).unwrap_or(0),
            champion_id: item.get("championId").and_then(|v| v.as_i64()).unwrap_or(0),
            champion_pick_intent: item
                .get("championPickIntent")
                .and_then(|v| v.as_i64())
                .unwrap_or(0),
            assigned_position: item
                .get("assignedPosition")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
        })
        .collect()
}

fn parse_bans(arr: Option<&Vec<Value>>) -> Vec<i64> {
    let Some(items) = arr else {
        return Vec::new();
    };
    items
        .iter()
        .filter_map(|v| v.as_i64())
        .filter(|&id| id > 0)
        .collect()
}

pub async fn poll_lcu_state() -> LcuSnapshot {
    let Some(creds) = find_lcu_credentials() else {
        return LcuSnapshot {
            connected: false,
            summoner_name: None,
            gameflow_phase: "Disconnected".to_string(),
            top_mastery_ids: Vec::new(),
            champ_select: None,
        };
    };

    let client = match reqwest::Client::builder()
        .danger_accept_invalid_certs(true)
        .timeout(std::time::Duration::from_millis(1200))
        .build()
    {
        Ok(c) => c,
        Err(_) => {
            return LcuSnapshot {
                connected: false,
                summoner_name: None,
                gameflow_phase: "Disconnected".to_string(),
                top_mastery_ids: Vec::new(),
                champ_select: None,
            };
        }
    };

    let auth_raw = format!("riot:{}", creds.token);
    let auth_header = format!("Basic {}", general_purpose::STANDARD.encode(auth_raw));
    let base_url = format!("https://127.0.0.1:{}", creds.port);

    let phase_res = client
        .get(format!("{}/lol-gameflow/v1/gameflow-phase", base_url))
        .header("Authorization", &auth_header)
        .send()
        .await;

    let gameflow_phase = match phase_res {
        Ok(resp) if resp.status().is_success() => resp
            .json::<String>()
            .await
            .unwrap_or_else(|_| "None".to_string()),
        _ => {
            return LcuSnapshot {
                connected: false,
                summoner_name: None,
                gameflow_phase: "Disconnected".to_string(),
                top_mastery_ids: Vec::new(),
                champ_select: None,
            };
        }
    };

    let mut summoner_name = None;
    if let Ok(resp) = client
        .get(format!("{}/lol-summoner/v1/current-summoner", base_url))
        .header("Authorization", &auth_header)
        .send()
        .await
    {
        if let Ok(val) = resp.json::<Value>().await {
            let game_name = val.get("gameName").and_then(|v| v.as_str()).unwrap_or("");
            let tag = val.get("tagLine").and_then(|v| v.as_str()).unwrap_or("");
            if !game_name.is_empty() {
                summoner_name = Some(if !tag.is_empty() {
                    format!("{}#{}", game_name, tag)
                } else {
                    game_name.to_string()
                });
            } else if let Some(disp) = val.get("displayName").and_then(|v| v.as_str()) {
                if !disp.is_empty() {
                    summoner_name = Some(disp.to_string());
                }
            }
        }
    }

    // Read top mastery champions for the logged-in summoner
    let mut top_mastery_ids = Vec::new();
    if let Ok(resp) = client
        .get(format!(
            "{}/lol-champion-mastery/v1/local-player/champion-mastery",
            base_url
        ))
        .header("Authorization", &auth_header)
        .send()
        .await
    {
        if resp.status().is_success() {
            if let Ok(arr) = resp.json::<Vec<Value>>().await {
                for item in arr.iter().take(18) {
                    if let Some(cid) = item.get("championId").and_then(|v| v.as_i64()) {
                        if cid > 0 {
                            top_mastery_ids.push(cid);
                        }
                    }
                }
            }
        }
    }

    let mut champ_select = None;
    if gameflow_phase == "ChampSelect" {
        if let Ok(resp) = client
            .get(format!("{}/lol-champ-select/v1/session", base_url))
            .header("Authorization", &auth_header)
            .send()
            .await
        {
            if resp.status().is_success() {
                if let Ok(val) = resp.json::<Value>().await {
                    let timer_phase = val
                        .get("timer")
                        .and_then(|t| t.get("phase"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string();
                    let time_left_ms = val
                        .get("timer")
                        .and_then(|t| t.get("adjustedTimeLeftInPhase"))
                        .and_then(|v| v.as_i64())
                        .unwrap_or(0);
                    let local_player_cell_id = val
                        .get("localPlayerCellId")
                        .and_then(|v| v.as_i64())
                        .unwrap_or(-1);

                    let mut is_ban_phase = timer_phase == "PLANNING";
                    let mut is_my_turn = false;
                    let mut my_action_type = String::new();
                    if let Some(actions) = val.get("actions").and_then(|a| a.as_array()) {
                        for group in actions {
                            if let Some(list) = group.as_array() {
                                for act in list {
                                    let in_prog = act
                                        .get("isInProgress")
                                        .and_then(|v| v.as_bool())
                                        .unwrap_or(false);
                                    let kind = act
                                        .get("type")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("");
                                    let actor_cell = act
                                        .get("actorCellId")
                                        .and_then(|v| v.as_i64())
                                        .unwrap_or(-99);
                                    if in_prog && kind == "ban" {
                                        is_ban_phase = true;
                                    }
                                    if in_prog && actor_cell == local_player_cell_id {
                                        is_my_turn = true;
                                        my_action_type = kind.to_string();
                                    }
                                }
                            }
                        }
                    }

                    let my_team = parse_slots(val.get("myTeam").and_then(|v| v.as_array()));
                    let their_team = parse_slots(val.get("theirTeam").and_then(|v| v.as_array()));
                    let my_bans = parse_bans(
                        val.get("bans")
                            .and_then(|b| b.get("myTeamBans"))
                            .and_then(|v| v.as_array()),
                    );
                    let their_bans = parse_bans(
                        val.get("bans")
                            .and_then(|b| b.get("theirTeamBans"))
                            .and_then(|v| v.as_array()),
                    );

                    champ_select = Some(ChampSelectData {
                        timer_phase,
                        is_ban_phase,
                        is_my_turn,
                        my_action_type,
                        time_left_ms,
                        local_player_cell_id,
                        my_team,
                        their_team,
                        my_bans,
                        their_bans,
                    });
                }
            }
        }
    }

    LcuSnapshot {
        connected: true,
        summoner_name,
        gameflow_phase,
        top_mastery_ids,
        champ_select,
    }
}

fn build_lcu_client() -> Result<(reqwest::Client, String, String), String> {
    let creds = find_lcu_credentials().ok_or_else(|| "Клиент LoL не найден".to_string())?;
    let client = reqwest::Client::builder()
        .danger_accept_invalid_certs(true)
        .timeout(std::time::Duration::from_millis(2000))
        .build()
        .map_err(|e| e.to_string())?;
    let auth_raw = format!("riot:{}", creds.token);
    let auth_header = format!("Basic {}", general_purpose::STANDARD.encode(auth_raw));
    let base_url = format!("https://127.0.0.1:{}", creds.port);
    Ok((client, base_url, auth_header))
}

pub async fn accept_ready_check() -> Result<(), String> {
    let (client, base_url, auth_header) = build_lcu_client()?;
    let resp = client
        .post(format!("{}/lol-matchmaking/v1/ready-check/accept", base_url))
        .header("Authorization", &auth_header)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if resp.status().is_success() {
        Ok(())
    } else {
        Err(format!("LCU error: {}", resp.status()))
    }
}

pub async fn pick_or_ban_champion(champion_key: i64, lock: bool) -> Result<String, String> {
    let (client, base_url, auth_header) = build_lcu_client()?;
    let session_resp = client
        .get(format!("{}/lol-champ-select/v1/session", base_url))
        .header("Authorization", &auth_header)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !session_resp.status().is_success() {
        return Err("Сейчас нет активного выбора чемпионов".to_string());
    }

    let val: Value = session_resp.json().await.map_err(|e| e.to_string())?;
    let local_cell = val
        .get("localPlayerCellId")
        .and_then(|v| v.as_i64())
        .unwrap_or(-1);

    let mut active_action_id: Option<i64> = None;
    let mut fallback_pick_id: Option<i64> = None;

    if let Some(actions) = val.get("actions").and_then(|a| a.as_array()) {
        for group in actions {
            if let Some(list) = group.as_array() {
                for act in list {
                    let actor = act.get("actorCellId").and_then(|v| v.as_i64()).unwrap_or(-99);
                    if actor != local_cell {
                        continue;
                    }
                    let completed = act.get("completed").and_then(|v| v.as_bool()).unwrap_or(true);
                    if completed {
                        continue;
                    }
                    let id = act.get("id").and_then(|v| v.as_i64());
                    let in_prog = act.get("isInProgress").and_then(|v| v.as_bool()).unwrap_or(false);
                    let kind = act.get("type").and_then(|v| v.as_str()).unwrap_or("");
                    if in_prog {
                        active_action_id = id;
                    } else if kind == "pick" && fallback_pick_id.is_none() {
                        fallback_pick_id = id;
                    }
                }
            }
        }
    }

    let action_id = active_action_id
        .or(fallback_pick_id)
        .ok_or_else(|| "Сейчас не твой ход и нет доступного действия".to_string())?;

    let is_hover_only = active_action_id.is_none();
    let body = serde_json::json!({
        "championId": champion_key,
        "completed": if is_hover_only { false } else { lock }
    });

    let patch_resp = client
        .patch(format!(
            "{}/lol-champ-select/v1/session/actions/{}",
            base_url, action_id
        ))
        .header("Authorization", &auth_header)
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if patch_resp.status().is_success() {
        Ok(if is_hover_only {
            "Предвыбор (hover) установлен".to_string()
        } else if lock {
            "Чемпион зафиксирован!".to_string()
        } else {
            "Чемпион выбран".to_string()
        })
    } else {
        let status = patch_resp.status();
        let msg = patch_resp.text().await.unwrap_or_default();
        Err(format!("Не удалось выбрать ({}): {}", status, msg))
    }
}
