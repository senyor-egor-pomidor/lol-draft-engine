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

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(map_mirror::Engine::default())
        .manage(updater::UpdaterState::default())
        .invoke_handler(tauri::generate_handler![
            get_lcu_state,
            get_opgg_matchups,
            updater::updater_get_config,
            updater::updater_check,
            updater::updater_download,
            updater::updater_cancel_download,
            updater::updater_install_and_restart,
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
