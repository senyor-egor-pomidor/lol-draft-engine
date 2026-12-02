#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod lcu;
mod opgg;
mod remote;
mod updater;

#[tauri::command]
async fn get_lcu_state() -> lcu::LcuSnapshot {
    lcu::poll_lcu_state().await
}

#[tauri::command]
async fn get_opgg_matchups(champion: String, position: String) -> opgg::OpggMatchupResult {
    opgg::fetch_matchups_for_enemy(&champion, &position).await
}

#[tauri::command]
fn get_remote_info() -> remote::RemoteInfo {
    remote::get_remote_info()
}

#[tauri::command]
fn sync_remote_catalog(version: String, pool_ids: Vec<String>, champions: Vec<remote::RemoteChamp>) {
    remote::update_cache(version, pool_ids, champions);
}

#[tauri::command]
async fn check_github_update(repo: String) -> updater::UpdateInfo {
    updater::check_github_release(&repo).await
}

#[tauri::command]
async fn install_github_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    updater::download_and_replace(&url).await?;
    app.exit(0);
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .setup(|_app| {
            remote::spawn_remote_server();
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_lcu_state,
            get_opgg_matchups,
            get_remote_info,
            sync_remote_catalog,
            check_github_update,
            install_github_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
