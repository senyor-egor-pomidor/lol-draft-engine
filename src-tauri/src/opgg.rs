use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OpggMatchupResult {
    pub ok: bool,
    pub source: String,
    pub counters: HashMap<String, f64>,
    pub counter_games: HashMap<String, i64>,
}

fn map_role(role: &str) -> &'static str {
    match role {
        "TOP" => "top",
        "JGL" => "jungle",
        "MID" => "mid",
        "BOT" => "adc",
        "SUP" => "support",
        _ => "mid",
    }
}

fn extract_json_payload(raw: &str) -> Option<Value> {
    if let Ok(v) = serde_json::from_str::<Value>(raw) {
        return Some(v);
    }
    for line in raw.lines() {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("data:") {
            let data = rest.trim();
            if let Ok(v) = serde_json::from_str::<Value>(data) {
                return Some(v);
            }
        }
    }
    None
}

fn collect_counters(
    val: &Value,
    out: &mut HashMap<String, f64>,
    out_games: &mut HashMap<String, i64>,
) {
    match val {
        Value::Object(map) => {
            let cid_num = map.get("champion_id").and_then(|v| v.as_i64());
            let name = map
                .get("champion_name")
                .or_else(|| map.get("name"))
                .or_else(|| map.get("champion"))
                .and_then(|v| v.as_str());
            let wr = map
                .get("win_rate")
                .or_else(|| map.get("winRate"))
                .and_then(|v| v.as_f64());
            let games = map
                .get("play")
                .or_else(|| map.get("games"))
                .or_else(|| map.get("total_games"))
                .and_then(|v| v.as_i64());

            if let Some(w) = wr {
                let pct = if w <= 1.0 { w * 100.0 } else { w };
                if pct > 20.0 && pct < 80.0 {
                    let rounded = (pct * 10.0).round() / 10.0;
                    if let Some(n) = name {
                        let clean_key = n.replace([' ', '\'', '.'], "");
                        out.insert(clean_key.clone(), rounded);
                        if let Some(g) = games {
                            if g > 0 {
                                out_games.insert(clean_key, g);
                            }
                        }
                    }
                    if let Some(num) = cid_num {
                        if num > 0 {
                            let k = format!("key:{}", num);
                            out.insert(k.clone(), rounded);
                            if let Some(g) = games {
                                if g > 0 {
                                    out_games.insert(k, g);
                                }
                            }
                        }
                    }
                }
            }

            for v in map.values() {
                collect_counters(v, out, out_games);
            }
        }
        Value::Array(arr) => {
            for item in arr {
                collect_counters(item, out, out_games);
            }
        }
        _ => {}
    }
}

pub async fn fetch_matchups_for_enemy(champion: &str, role: &str) -> OpggMatchupResult {
    let client = match reqwest::Client::builder()
        .timeout(std::time::Duration::from_millis(4500))
        .build()
    {
        Ok(c) => c,
        Err(_) => {
            return OpggMatchupResult {
                ok: false,
                source: "Local".to_string(),
                counters: HashMap::new(),
                counter_games: HashMap::new(),
            };
        }
    };

    let body = json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {
            "name": "lol_get_champion_analysis",
            "arguments": {
                "champion": champion.to_lowercase(),
                "position": map_role(role),
                "desired_output_fields": [
                    "data.counters",
                    "data.weak_counters",
                    "data.strong_counters"
                ]
            }
        }
    });

    let resp = match client
        .post("https://mcp-api.op.gg/mcp")
        .header("Content-Type", "application/json")
        .header("Accept", "application/json, text/event-stream")
        .json(&body)
        .send()
        .await
    {
        Ok(r) if r.status().is_success() => r,
        _ => {
            return OpggMatchupResult {
                ok: false,
                source: "Local".to_string(),
                counters: HashMap::new(),
                counter_games: HashMap::new(),
            };
        }
    };

    let text = match resp.text().await {
        Ok(t) => t,
        Err(_) => {
            return OpggMatchupResult {
                ok: false,
                source: "Local".to_string(),
                counters: HashMap::new(),
                counter_games: HashMap::new(),
            };
        }
    };

    let mut counters = HashMap::new();
    let mut counter_games = HashMap::new();
    if let Some(root) = extract_json_payload(&text) {
        if let Some(inner_text) = root
            .get("result")
            .and_then(|r| r.get("content"))
            .and_then(|c| c.get(0))
            .and_then(|item| item.get("text"))
            .and_then(|t| t.as_str())
        {
            if let Some(inner_json) = extract_json_payload(inner_text) {
                collect_counters(&inner_json, &mut counters, &mut counter_games);
            }
        } else {
            collect_counters(&root, &mut counters, &mut counter_games);
        }
    }

    OpggMatchupResult {
        ok: !counters.is_empty(),
        source: if counters.is_empty() {
            "Local".to_string()
        } else {
            "OP.GG".to_string()
        },
        counters,
        counter_games,
    }
}
