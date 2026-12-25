// "Traer de la web": comandos que llama React (components/gallery/web-import.tsx).
// La conexión en sí está en web_bridge.rs.
use std::process::Command;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::{State, WebviewWindow, ipc::Response};

use crate::web_bridge::WebBridge;

/// Dónde está DottoSora en el navegador. Los dibujos del navegador van por
/// dirección: cuando la web se publique, hay que poner aquí la suya.
const WEB_ORIGIN: &str = "http://localhost:5173";
/// Tiempo para ir al navegador y pulsar "Enviar"
const WAIT: Duration = Duration::from_secs(5 * 60);

struct Pending {
  token: String,
  url: String,
  /// Se lo lleva wait()
  bridge: Option<WebBridge>,
  stop: Arc<AtomicBool>,
}

#[derive(Default)]
pub struct WebImport(Mutex<Option<Pending>>);

/// Empieza a escuchar y devuelve el enlace que hay que abrir. Cancela la anterior
#[tauri::command]
pub fn web_import_start(token: String, state: State<WebImport>) -> Result<String, String> {
  // Va dentro de un enlace: solo letras, números y guiones
  if token.len() < 16 || !token.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
    return Err("clave no válida".into());
  }
  let bridge = WebBridge::open(token.clone(), WEB_ORIGIN.into()).map_err(|e| e.to_string())?;
  let url = format!("{WEB_ORIGIN}/#traer={}.{token}", bridge.port());
  let next = Pending { token, url: url.clone(), stop: bridge.stop_handle(), bridge: Some(bridge) };
  if let Some(old) = state.0.lock().unwrap().replace(next) {
    old.stop.store(true, Ordering::Relaxed);
  }
  Ok(url)
}

/// Abre el enlace en el navegador de siempre
#[tauri::command]
pub fn web_import_open(state: State<WebImport>) -> Result<(), String> {
  let url = match &*state.0.lock().unwrap() {
    Some(pending) => pending.url.clone(),
    None => return Err("no hay nada que abrir".into()),
  };
  let mut command = if cfg!(target_os = "windows") {
    let mut c = Command::new("rundll32");
    c.arg("url.dll,FileProtocolHandler");
    c
  } else if cfg!(target_os = "macos") {
    Command::new("open")
  } else {
    Command::new("xdg-open")
  };
  command.arg(url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

/// Espera los dibujos y los devuelve tal como llegan (JSON)
#[tauri::command]
pub async fn web_import_wait(
  token: String,
  window: WebviewWindow,
  state: State<'_, WebImport>,
) -> Result<Response, String> {
  let bridge = match &mut *state.0.lock().unwrap() {
    Some(pending) if pending.token == token => pending.bridge.take(),
    _ => None,
  }
  .ok_or("ya no se está esperando")?;

  // En otro hilo: esperar aquí pararía el resto de la app
  let body = tauri::async_runtime::spawn_blocking(move || bridge.wait(WAIT))
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| format!("{e:?}"))?;
  let _ = window.set_focus(); // de vuelta a la app
  Ok(Response::new(body))
}

#[tauri::command]
pub fn web_import_cancel(token: String, state: State<WebImport>) {
  let mut pending = state.0.lock().unwrap();
  if pending.as_ref().is_some_and(|p| p.token == token)
    && let Some(old) = pending.take()
  {
    old.stop.store(true, Ordering::Relaxed);
  }
}
