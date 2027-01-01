// Foto de lo que se ve en la ventana, para las capturas de pantalla. El navegador
// solo deja hacerla preguntando cada vez; aquí se le pide directamente a WebView2.

/// PNG en base64, con los píxeles reales de la pantalla
#[tauri::command]
pub async fn capture_window(window: tauri::WebviewWindow) -> Result<String, String> {
  tauri::async_runtime::spawn_blocking(move || capture(&window))
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(not(windows))]
fn capture(_window: &tauri::WebviewWindow) -> Result<String, String> {
  Err("solo en Windows".into())
}

#[cfg(windows)]
fn capture(window: &tauri::WebviewWindow) -> Result<String, String> {
  use std::{sync::mpsc, time::Duration};
  use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
  use windows::core::w;

  let (send, receive) = mpsc::channel::<Result<String, String>>();
  window
    .with_webview(move |webview| {
      let answer = send.clone();
      let done = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |result, json| {
        let _ = answer.send(result.map_err(|e| e.message()).and_then(|()| image_of(&json)));
        Ok(())
      }));
      // SAFETY: with_webview lo ejecuta en el hilo de la ventana, el único que puede usarla
      let asked = unsafe {
        webview.controller().CoreWebView2().and_then(|view| {
          view.CallDevToolsProtocolMethod(w!("Page.captureScreenshot"), w!(r#"{"format":"png"}"#), &done)
        })
      };
      if let Err(e) = asked {
        let _ = send.send(Err(e.message()));
      }
    })
    .map_err(|e| e.to_string())?;
  receive.recv_timeout(Duration::from_secs(10)).map_err(|e| e.to_string())?
}

/// Responde {"data": "<base64>"}
#[cfg(windows)]
fn image_of(json: &str) -> Result<String, String> {
  let answer: serde_json::Value = serde_json::from_str(json).map_err(|e| e.to_string())?;
  answer["data"].as_str().map(str::to_string).ok_or_else(|| "sin imagen".into())
}
