#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod lcu;
mod opgg;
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
async fn check_github_update(repo: String) -> updater::UpdateInfo {
    updater::check_github_release(&repo).await
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_lcu_state,
            get_opgg_matchups,
            check_github_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
