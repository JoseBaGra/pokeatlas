mod graphql;

use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use async_graphql::{EmptyMutation, EmptySubscription, Request, Schema, Variables};
use graphql::{AppSchema, Db, QueryRoot};
use rusqlite::Connection;
use serde_json::Value;
use tauri::{AppHandle, Manager, State};

const DB_FILENAME: &str = "pokeapi.sqlite3";
const DB_VERSION: &str = "30/11/2026";
const SEED_DB_BYTES: &[u8] = include_bytes!("../resources/pokeapi.sqlite3");

/// Ensures the local SQLite database exists in the app data directory,
/// populating it from embedded resources if necessary, and refreshing it
/// whenever DB_VERSION changes (e.g. after regenerating the seed database).
fn init_database(app: &AppHandle) -> Result<PathBuf, Box<dyn std::error::Error>> {
    let data_dir = app.path().app_data_dir()?;
    fs::create_dir_all(&data_dir)?;

    let db_path = data_dir.join(DB_FILENAME);
    let version_path = data_dir.join("pokeapi.version");
    let current_version = fs::read_to_string(&version_path).unwrap_or_default();
    if !db_path.exists() || current_version != DB_VERSION {
        fs::write(&db_path, SEED_DB_BYTES)?;
        fs::write(&version_path, DB_VERSION)?;
    }

    Ok(db_path)
}

#[tauri::command]
async fn graphql(
    schema: State<'_, AppSchema>,
    query: String,
    variables: Option<Value>,
) -> Result<Value, String> {
    let mut request = Request::new(query);
    if let Some(vars) = variables {
        request = request.variables(Variables::from_json(vars));
    }

    let response = schema.execute(request).await;

    serde_json::to_value(response).map_err(|err| err.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let db_path =
                init_database(app.handle()).expect("Failed to initialize local SQLite database");

            let conn =
                Connection::open(db_path).expect("Failed to open SQLite database connection");

            let schema = Schema::build(QueryRoot, EmptyMutation, EmptySubscription)
                .data(Db(Mutex::new(conn)))
                .finish();

            app.manage(schema);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![graphql])
        .run(tauri::generate_context!())
        .expect("Error while running Tauri application");
}
