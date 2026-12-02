use crate::lcu;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::net::UdpSocket;
use std::sync::{OnceLock, RwLock};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RemoteChamp {
    pub key: i64,
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RemoteStateCache {
    pub version: String,
    pub pool_ids: Vec<String>,
    pub champions: Vec<RemoteChamp>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RemoteInfo {
    pub url: String,
    pub ip: String,
    pub port: u16,
    pub token: String,
}

static BOUND_PORT: OnceLock<u16> = OnceLock::new();
static AUTH_TOKEN: OnceLock<String> = OnceLock::new();
static CACHE: OnceLock<RwLock<RemoteStateCache>> = OnceLock::new();

fn generate_token() -> String {
    const CHARS: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos() as u64)
        .unwrap_or(123456789);
    let mut seed = nanos ^ ((std::process::id() as u64) << 16) ^ 0x9E3779B97F4A7C15;
    let mut out = String::with_capacity(6);
    for _ in 0..6 {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        let idx = ((seed >> 32) as usize) % CHARS.len();
        out.push(CHARS[idx] as char);
    }
    out
}

fn get_auth_token() -> &'static str {
    AUTH_TOKEN.get_or_init(generate_token).as_str()
}

fn get_cache() -> &'static RwLock<RemoteStateCache> {
    CACHE.get_or_init(|| {
        RwLock::new(RemoteStateCache {
            version: "14.23.1".to_string(),
            pool_ids: Vec::new(),
            champions: Vec::new(),
        })
    })
}

pub fn update_cache(version: String, pool_ids: Vec<String>, champions: Vec<RemoteChamp>) {
    if let Ok(mut guard) = get_cache().write() {
        guard.version = version;
        guard.pool_ids = pool_ids;
        if !champions.is_empty() {
            guard.champions = champions;
        }
    }
}

pub fn detect_lan_ip() -> String {
    if let Ok(sock) = UdpSocket::bind("0.0.0.0:0") {
        if sock.connect("8.8.8.8:80").is_ok() {
            if let Ok(addr) = sock.local_addr() {
                return addr.ip().to_string();
            }
        }
    }
    "127.0.0.1".to_string()
}

pub fn get_remote_info() -> RemoteInfo {
    let ip = detect_lan_ip();
    let port = *BOUND_PORT.get().unwrap_or(&17890);
    let token = get_auth_token().to_string();
    RemoteInfo {
        url: format!("http://{}:{}/?token={}", ip, port, token),
        ip,
        port,
        token,
    }
}

const MOBILE_HTML: &str = r#"<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<title>LoL Draft Remote</title>
<style>
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;}
  body{margin:0;background:#091612;color:#EFF6F2;padding:14px;padding-bottom:40px;}
  .card{background:#12261F;border:1px solid #234237;border-radius:16px;padding:14px;margin-bottom:12px;}
  .title{font-size:18px;font-weight:800;margin:0 0 6px;}
  .muted{color:#96B5A7;font-size:13px;}
  .btn{width:100%;padding:16px;border:none;border-radius:14px;font-size:17px;font-weight:800;cursor:pointer;}
  .btn-accept{background:#D92B3A;color:#fff;font-size:20px;padding:22px;animation:pulse 1.2s infinite;}
  .btn-gold{background:#D4A853;color:#091612;}
  .btn-outline{background:#0D1E18;color:#EFF6F2;border:1px solid #325E4E;margin-top:8px;}
  @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.02)}}
  input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid #325E4E;background:#091612;color:#EFF6F2;font-size:15px;margin-bottom:10px;outline:none;}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-height:360px;overflow-y:auto;}
  .champ{background:#0D1E18;border:1px solid #234237;border-radius:12px;padding:8px;display:flex;flex-direction:column;align-items:center;color:#EFF6F2;cursor:pointer;}
  .champ.sel{border:2px solid #D4A853;background:#1A352C;}
  .champ img{width:48px;height:48px;border-radius:10px;object-fit:cover;}
  .champ span{font-size:12px;font-weight:700;margin-top:5px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;}
  .badge{display:inline-block;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:800;background:#D92B3A;color:#fff;}
  .msg{padding:10px 12px;border-radius:10px;background:#1A352C;border:1px solid #325E4E;font-size:13px;margin-top:10px;}
</style>
</head>
<body>
  <div class="card">
    <div class="title" id="statusTitle">Подключение к ПК...</div>
    <div class="muted" id="statusSub">Ожидание данных LoL</div>
    <div id="turnBadge" style="margin-top:8px;display:none"><span class="badge" id="turnText">ТВОЙ ХОД!</span></div>
  </div>

  <div id="readyBox" class="card" style="display:none">
    <button class="btn btn-accept" onclick="acceptGame()">ПРИНЯТЬ ИГРУ!</button>
  </div>

  <div id="pickBox" class="card" style="display:none">
    <div class="title" style="font-size:16px">Выбор чемпиона</div>
    <input id="q" placeholder="Поиск чемпиона..." oninput="renderList()"/>
    <div class="grid" id="list"></div>
    <div id="actions" style="margin-top:12px;display:none">
      <button class="btn btn-gold" onclick="pickChamp(true)">ПИКНУТЬ И ЗАФИКСИРОВАТЬ</button>
      <button class="btn btn-outline" onclick="pickChamp(false)">Просто подсветить (Hover)</button>
    </div>
    <div id="toast" class="msg" style="display:none"></div>
  </div>

<script>
const TOKEN = new URLSearchParams(window.location.search).get('token') || '';
const RU_PHASE = {
  Disconnected:"Клиент LoL не найден", None:"Главное меню", Lobby:"Лобби",
  Matchmaking:"Поиск игры...", ReadyCheck:"МАТЧ НАЙДЕН!", ChampSelect:"Выбор чемпионов",
  InProgress:"В игре", EndOfGame:"Конец игры"
};
let state = null;
let selectedKey = null;

async function poll(){
  try{
    const r = await fetch('/api/state');
    state = await r.json();
    const lcu = state.lcu || {};
    document.getElementById('statusTitle').textContent = (lcu.summoner_name || 'LoL Client') + ' • ' + (RU_PHASE[lcu.gameflow_phase] || lcu.gameflow_phase);
    document.getElementById('statusSub').textContent = lcu.connected ? 'Подключено по Wi-Fi к твоему ПК' : 'Запусти клиент LoL на ПК';
    document.getElementById('readyBox').style.display = lcu.gameflow_phase === 'ReadyCheck' ? 'block' : 'none';
    const inCs = lcu.gameflow_phase === 'ChampSelect' && lcu.champ_select;
    document.getElementById('pickBox').style.display = inCs ? 'block' : 'none';
    const tb = document.getElementById('turnBadge');
    if(inCs && lcu.champ_select.is_my_turn){
      tb.style.display = 'block';
      document.getElementById('turnText').textContent = lcu.champ_select.my_action_type === 'ban' ? 'ТВОЙ БАН!' : 'ТВОЙ ПИК!';
    } else {
      tb.style.display = 'none';
    }
    if(inCs && !document.getElementById('list').children.length) renderList();
  }catch(e){}
}

function renderList(){
  if(!state) return;
  const q = (document.getElementById('q').value || '').toLowerCase().trim();
  const ver = state.version || '14.23.1';
  const poolSet = new Set(state.pool_ids || []);
  let list = (state.champions || []).slice();
  list.sort((a,b) => (poolSet.has(b.id)?1:0) - (poolSet.has(a.id)?1:0));
  if(q) list = list.filter(c => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
  const el = document.getElementById('list');
  el.innerHTML = '';
  list.slice(0, 60).forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'champ' + (selectedKey === c.key ? ' sel' : '');
    btn.onclick = () => {
      selectedKey = c.key;
      document.getElementById('actions').style.display = 'block';
      renderList();
    };
    btn.innerHTML = `<img src="https://ddragon.leagueoflegends.com/cdn/${ver}/img/champion/${c.id}.png"/><span>${poolSet.has(c.id)?'★ ':''}${c.name}</span>`;
    el.appendChild(btn);
  });
}

async function acceptGame(){
  const r = await fetch('/api/accept?token=' + encodeURIComponent(TOKEN), {
    method:'POST',
    headers:{'X-Auth-Token': TOKEN}
  });
  const d = await r.json();
  showToast(d.message || 'Готово!');
}

async function pickChamp(lock){
  if(!selectedKey) return;
  const r = await fetch('/api/pick?token=' + encodeURIComponent(TOKEN), {
    method:'POST',
    headers:{'Content-Type':'application/json', 'X-Auth-Token': TOKEN},
    body: JSON.stringify({championKey: selectedKey, lock})
  });
  const d = await r.json();
  showToast(d.message || 'Отправлено');
}

function showToast(txt){
  const t = document.getElementById('toast');
  t.textContent = txt;
  t.style.display = 'block';
  setTimeout(() => t.style.display = 'none', 3000);
}

poll();
setInterval(poll, 1200);
</script>
</body>
</html>"#;

fn http_response(status: &str, content_type: &str, body: &str) -> Vec<u8> {
    format!(
        "HTTP/1.1 {}\r\nContent-Type: {}; charset=utf-8\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n{}",
        status,
        content_type,
        body.len(),
        body
    )
    .into_bytes()
}

fn check_request_token(req: &str, full_path: &str) -> bool {
    let expected = get_auth_token();
    if let Some(query) = full_path.split('?').nth(1) {
        for pair in query.split('&') {
            if let Some(val) = pair.strip_prefix("token=") {
                if val.eq_ignore_ascii_case(expected) {
                    return true;
                }
            }
        }
    }
    for line in req.lines() {
        if let Some((k, v)) = line.split_once(':') {
            if k.trim().eq_ignore_ascii_case("x-auth-token") && v.trim().eq_ignore_ascii_case(expected) {
                return true;
            }
        }
    }
    false
}

pub fn spawn_remote_server() {
    let _ = get_auth_token();
    tauri::async_runtime::spawn(async move {
        let listener = match TcpListener::bind("0.0.0.0:17890").await {
            Ok(l) => {
                let _ = BOUND_PORT.set(17890);
                l
            }
            Err(_) => match TcpListener::bind("0.0.0.0:0").await {
                Ok(l) => {
                    if let Ok(addr) = l.local_addr() {
                        let _ = BOUND_PORT.set(addr.port());
                    }
                    l
                }
                Err(_) => return,
            },
        };

        loop {
            let Ok((mut stream, _)) = listener.accept().await else {
                continue;
            };
            tauri::async_runtime::spawn(async move {
                let mut buf = [0u8; 8192];
                let Ok(n) = stream.read(&mut buf).await else {
                    return;
                };
                if n == 0 {
                    return;
                }
                let req = String::from_utf8_lossy(&buf[..n]);
                let first_line = req.lines().next().unwrap_or("");
                let mut parts = first_line.split_whitespace();
                let method = parts.next().unwrap_or("");
                let full_path = parts.next().unwrap_or("/");
                let path = full_path.split('?').next().unwrap_or("/");

                let body = req.split("\r\n\r\n").nth(1).unwrap_or("");

                let resp = match (method, path) {
                    ("GET", "/") => http_response("200 OK", "text/html", MOBILE_HTML),
                    ("GET", "/api/state") => {
                        let snap = lcu::poll_lcu_state().await;
                        let cache = get_cache().read().ok().map(|c| c.clone()).unwrap_or(RemoteStateCache {
                            version: "14.23.1".to_string(),
                            pool_ids: Vec::new(),
                            champions: Vec::new(),
                        });
                        let payload = json!({
                            "lcu": snap,
                            "version": cache.version,
                            "pool_ids": cache.pool_ids,
                            "champions": cache.champions,
                        })
                        .to_string();
                        http_response("200 OK", "application/json", &payload)
                    }
                    ("POST", "/api/accept") => {
                        if !check_request_token(&req, full_path) {
                            http_response("401 Unauthorized", "application/json", r#"{"ok":false,"message":"401 Unauthorized: неверный токен"}"#)
                        } else {
                            let msg = match lcu::accept_ready_check().await {
                                Ok(_) => json!({"ok": true, "message": "Игра принята!"}).to_string(),
                                Err(e) => json!({"ok": false, "message": e}).to_string(),
                            };
                            http_response("200 OK", "application/json", &msg)
                        }
                    }
                    ("POST", "/api/pick") => {
                        if !check_request_token(&req, full_path) {
                            http_response("401 Unauthorized", "application/json", r#"{"ok":false,"message":"401 Unauthorized: неверный токен"}"#)
                        } else {
                            let parsed: serde_json::Value = serde_json::from_str(body).unwrap_or_default();
                            let ckey = parsed.get("championKey").and_then(|v| v.as_i64()).unwrap_or(0);
                            let lock = parsed.get("lock").and_then(|v| v.as_bool()).unwrap_or(false);
                            let msg = if ckey > 0 {
                                match lcu::pick_or_ban_champion(ckey, lock).await {
                                    Ok(m) => json!({"ok": true, "message": m}).to_string(),
                                    Err(e) => json!({"ok": false, "message": e}).to_string(),
                                }
                            } else {
                                json!({"ok": false, "message": "Неверный ID чемпиона"}).to_string()
                            };
                            http_response("200 OK", "application/json", &msg)
                        }
                    }
                    ("OPTIONS", _) => http_response("204 No Content", "text/plain", ""),
                    _ => http_response("404 Not Found", "text/plain", "Not Found"),
                };

                let _ = stream.write_all(&resp).await;
            });
        }
    });
}
