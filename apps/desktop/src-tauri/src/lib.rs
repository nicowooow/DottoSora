// Configuración principal de la app Tauri.
//
// Tauri abre una ventana nativa que muestra la app de React de `apps/web`:
//   - en desarrollo carga http://localhost:5173 (el servidor de Vite)
//   - en producción carga los archivos compilados de `apps/web/dist`
// (eso se define en tauri.conf.json -> "build").
//
// Aquí puedes añadir "comandos" de Rust que React puede llamar con
// `invoke("nombre")` de @tauri-apps/api, por ejemplo para guardar archivos.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .setup(|app| {
      // Solo en desarrollo: activa los logs en la terminal.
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
    .expect("error al iniciar la app de Tauri");
}
