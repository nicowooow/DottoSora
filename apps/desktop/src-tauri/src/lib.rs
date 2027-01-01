// Configuración principal de la app Tauri.
//
// Tauri abre una ventana nativa que muestra la app de React de `apps/web`:
//   - en desarrollo carga http://localhost:5173 (el servidor de Vite)
//   - en producción carga los archivos compilados de `apps/web/dist`
// (eso se define en tauri.conf.json -> "build").
//
// Aquí puedes añadir "comandos" de Rust que React puede llamar con
// `invoke("nombre")` de @tauri-apps/api, por ejemplo para guardar archivos.

mod capture;
mod graphics;
mod handwriting;
mod http;
mod mcp_files;
mod mcp_server;
mod mcp_stdio;
mod tablet;
mod web_bridge;
mod web_import;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  // Abierta por una IA como puente del MCP: sin ventana
  if std::env::args().nth(1).as_deref() == Some("--mcp") {
    return mcp_stdio::run();
  }
  graphics::prepare();
  tauri::Builder::default()
    .manage(web_import::WebImport::default())
    .manage(mcp_server::Mcp::default())
    .invoke_handler(tauri::generate_handler![
      capture::capture_window,
      graphics::set_dedicated_graphics,
      handwriting::handwriting_to_text,
      tablet::tablet_connected,
      mcp_files::mcp_read_image,
      mcp_files::mcp_write_export,
      mcp_server::mcp_start,
      mcp_server::mcp_stop,
      mcp_server::mcp_status,
      mcp_server::mcp_answer,
      web_import::web_import_start,
      web_import::web_import_open,
      web_import::web_import_wait,
      web_import::web_import_cancel,
    ])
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
