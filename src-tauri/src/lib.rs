use std::path::PathBuf;
use tauri_plugin_sql::{Migration, MigrationKind};

fn get_db_path() -> String {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|p| p.to_path_buf()))
        .unwrap_or_else(|| PathBuf::from("."));
    let db_path = exe_dir.join("journal.db");
    format!("sqlite:{}", db_path.display())
}

#[tauri::command]
fn get_db_url() -> String {
    get_db_path()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let db_url = get_db_path();

    let migrations = vec![
        Migration {
            version: 1,
            description: "create initial tables",
            sql: "
                CREATE TABLE IF NOT EXISTS projects (
                    id          INTEGER PRIMARY KEY AUTOINCREMENT,
                    name        TEXT NOT NULL UNIQUE,
                    color       TEXT DEFAULT '#2080f0'
                );

                CREATE TABLE IF NOT EXISTS work_entries (
                    id          INTEGER PRIMARY KEY AUTOINCREMENT,
                    date        DATE NOT NULL,
                    project     TEXT DEFAULT '',
                    title       TEXT NOT NULL,
                    content     TEXT NOT NULL,
                    is_important INTEGER DEFAULT 0,
                    is_urgent   INTEGER DEFAULT 0,
                    tags        TEXT DEFAULT '',
                    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS weekly_goals (
                    id          INTEGER PRIMARY KEY AUTOINCREMENT,
                    week_start  DATE NOT NULL,
                    content     TEXT NOT NULL,
                    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
                );
            ",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "add status column to work_entries",
            sql: "
                ALTER TABLE work_entries ADD COLUMN status TEXT DEFAULT 'in_progress';
            ",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "create app_settings table",
            sql: "
                CREATE TABLE IF NOT EXISTS app_settings (
                    key   TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                INSERT OR IGNORE INTO app_settings (key, value) VALUES ('api_base_url', 'https://api.deepseek.com/v1');
                INSERT OR IGNORE INTO app_settings (key, value) VALUES ('api_key', '');
                INSERT OR IGNORE INTO app_settings (key, value) VALUES ('api_model', 'deepseek-chat');
            ",
            kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(&db_url, migrations)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![get_db_url])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
