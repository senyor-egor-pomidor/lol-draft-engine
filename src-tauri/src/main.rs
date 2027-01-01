#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod lcu;
mod map_mirror;
use tauri::Manager;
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
        .manage(map_mirror::Engine::default())
        .invoke_handler(tauri::generate_handler![
            get_lcu_state,
            get_opgg_matchups,
            check_github_update,
            map_mirror::map_mirror_monitors,
            map_mirror::map_mirror_profiles,
            map_mirror::map_mirror_save,
            map_mirror::map_mirror_select,
            map_mirror::map_mirror_start,
            map_mirror::map_mirror_stop,
            map_mirror::editor::map_mirror_editor,
            map_mirror::editor::map_mirror_save_editor,
            map_mirror::editor::map_mirror_pause,
            map_mirror::map_mirror_status
        ])
        .build(tauri::generate_context!())
        .expect("error while running tauri application")
        .run(|app, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                app.state::<map_mirror::Engine>().shutdown();
            }
        });
}
