use tauri::Manager;

/// Enregistre un export (Excel ou PDF) dans le dossier Téléchargements de l'utilisateur
/// (Documents à défaut) sans écraser un fichier existant, et renvoie le chemin complet.
#[tauri::command]
fn save_download(app: tauri::AppHandle, name: String, data: Vec<u8>) -> Result<String, String> {
  let dir = app
    .path()
    .download_dir()
    .or_else(|_| app.path().document_dir())
    .map_err(|e| e.to_string())?;
  std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
  let safe: String = name
    .chars()
    .map(|c| if c.is_alphanumeric() || "._- ".contains(c) { c } else { '_' })
    .collect();
  let safe = if safe.trim_matches('.').is_empty() { String::from("export") } else { safe };
  let (stem, ext) = match safe.rfind('.') {
    Some(i) if i > 0 => (safe[..i].to_string(), safe[i..].to_string()),
    _ => (safe.clone(), String::new()),
  };
  let mut path = dir.join(&safe);
  let mut n = 2;
  while path.exists() {
    path = dir.join(format!("{stem} ({n}){ext}"));
    n += 1;
  }
  std::fs::write(&path, data).map_err(|e| e.to_string())?;
  Ok(path.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![save_download])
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
    .expect("error while building tauri application");
}
