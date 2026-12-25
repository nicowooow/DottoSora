// MCP: deja que una IA (Claude, Cursor...) vea el dibujo abierto y dibuje en él.
//
//   IA → HTTP en 127.0.0.1 → aquí → evento "mcp-request" → React (src/mcp) → mcp_answer
//
// Aquí solo se comprueba quién llama y se pasan los mensajes: lo que significa
// cada uno y las herramientas están en apps/web/src/mcp.
//   - Solo escucha en 127.0.0.1, y solo mientras esté iniciado desde la app.
//   - Hace falta la clave. Y ninguna página web puede llamar (llevan "Origin").
use std::collections::HashMap;
use std::io::{self, ErrorKind, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, mpsc};
use std::thread::JoinHandle;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

use crate::http::{read_body, read_head};

/// Siempre el mismo: la IA se configura una vez y vale para las siguientes
pub const PORT: u16 = 47823;
const MAX_BODY: usize = 32 * 1024 * 1024;
const IO_TIMEOUT: Duration = Duration::from_secs(10);
/// Lo que puede tardar la app en contestar
const ANSWER_TIMEOUT: Duration = Duration::from_secs(45);

/// Mensaje → respuesta ("" = no lleva). None = la app no contestó
type Handler = Arc<dyn Fn(String) -> Option<String> + Send + Sync>;

struct Server {
  port: u16,
  stop: Arc<AtomicBool>,
  thread: Option<JoinHandle<()>>,
}

impl Server {
  fn open(port: u16, token: String, handler: Handler) -> io::Result<Self> {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port))?;
    listener.set_nonblocking(true)?;
    let port = listener.local_addr()?.port();
    let stop = Arc::new(AtomicBool::new(false));
    let stopped = stop.clone();
    let token: Arc<str> = format!("Bearer {token}").into();
    let thread = std::thread::spawn(move || {
      while !stopped.load(Ordering::Relaxed) {
        match listener.accept() {
          Ok((stream, _)) => {
            let (token, handler) = (token.clone(), handler.clone());
            // Una conexión mala no estropea las demás
            std::thread::spawn(move || {
              let _ = serve(stream, &token, &handler);
            });
          }
          Err(_) => std::thread::sleep(Duration::from_millis(30)),
        }
      }
    });
    Ok(Self { port, stop, thread: Some(thread) })
  }
}

/// Al soltarlo, el puerto queda cerrado
impl Drop for Server {
  fn drop(&mut self) {
    self.stop.store(true, Ordering::Relaxed);
    if let Some(thread) = self.thread.take() {
      let _ = thread.join();
    }
  }
}

fn serve(mut stream: TcpStream, token: &str, handler: &Handler) -> io::Result<()> {
  stream.set_nonblocking(false)?;
  stream.set_read_timeout(Some(IO_TIMEOUT))?;
  stream.set_write_timeout(Some(IO_TIMEOUT))?;

  let head = read_head(&mut stream)?;
  if head.header("origin").is_some() {
    return answer(&mut stream, "403 Forbidden", "");
  }
  if head.header("authorization") != Some(token) {
    return answer(&mut stream, "401 Unauthorized", "");
  }
  let mut first = head.first().split(' ');
  let (method, path) = (first.next(), first.next());
  if path != Some("/mcp") {
    return answer(&mut stream, "404 Not Found", "");
  }
  // GET sería para que la app hable sin que le pregunten: no hace falta
  if method != Some("POST") {
    return answer(&mut stream, "405 Method Not Allowed", "");
  }
  let Some(length) = head.body_length(MAX_BODY) else {
    return answer(&mut stream, "413 Content Too Large", "");
  };
  let body = read_body(&mut stream, head, length)?;
  let Ok(message) = String::from_utf8(body) else {
    return answer(&mut stream, "400 Bad Request", "");
  };
  match handler(message) {
    Some(text) if text.is_empty() => answer(&mut stream, "202 Accepted", ""),
    Some(text) => answer(&mut stream, "200 OK", &text),
    None => answer(&mut stream, "504 Gateway Timeout", ""),
  }
}

fn answer(stream: &mut TcpStream, status: &str, json: &str) -> io::Result<()> {
  write!(
    stream,
    "HTTP/1.1 {status}\r\n\
     Content-Type: application/json\r\n\
     Content-Length: {}\r\n\
     Connection: close\r\n\r\n{json}",
    json.len()
  )?;
  stream.flush()
}

// ---------- Comandos que llama React ----------

/// Quién espera cada respuesta
#[derive(Default)]
struct Waiting {
  next: AtomicU64,
  senders: Mutex<HashMap<u64, mpsc::Sender<String>>>,
}

#[derive(Default)]
pub struct Mcp {
  server: Mutex<Option<Server>>,
  waiting: Arc<Waiting>,
}

#[derive(serde::Serialize)]
pub struct McpInfo {
  url: String,
  /// Este programa: con "--mcp" hace de puente (mcp_stdio.rs)
  exe: String,
}

#[derive(Clone, serde::Serialize)]
struct Request {
  id: u64,
  body: String,
}

fn info(server: &Server) -> McpInfo {
  McpInfo {
    url: format!("http://127.0.0.1:{}/mcp", server.port),
    exe: std::env::current_exe().map(|p| p.display().to_string()).unwrap_or_default(),
  }
}

#[tauri::command]
pub fn mcp_start(token: String, app: AppHandle, state: State<Mcp>) -> Result<McpInfo, String> {
  if token.len() < 32 || !token.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
    return Err("clave no válida".into());
  }
  let waiting = state.waiting.clone();
  let handler: Handler = Arc::new(move |body| {
    let id = waiting.next.fetch_add(1, Ordering::Relaxed);
    let (sender, receiver) = mpsc::channel();
    waiting.senders.lock().unwrap().insert(id, sender);
    let answer = app
      .emit("mcp-request", Request { id, body })
      .ok()
      .and_then(|()| receiver.recv_timeout(ANSWER_TIMEOUT).ok());
    waiting.senders.lock().unwrap().remove(&id);
    answer
  });
  let mut server = state.server.lock().unwrap();
  *server = None; // antes de abrir: es el mismo puerto
  let opened = Server::open(PORT, token, handler).map_err(|e| match e.kind() {
    ErrorKind::AddrInUse => "ocupado".to_string(),
    _ => e.to_string(),
  })?;
  Ok(info(server.insert(opened)))
}

#[tauri::command]
pub fn mcp_stop(state: State<Mcp>) {
  *state.server.lock().unwrap() = None;
}

/// None = parado. Al recargar la página, el servidor sigue
#[tauri::command]
pub fn mcp_status(state: State<Mcp>) -> Option<McpInfo> {
  state.server.lock().unwrap().as_ref().map(info)
}

#[tauri::command]
pub fn mcp_answer(id: u64, body: String, state: State<Mcp>) {
  if let Some(sender) = state.waiting.senders.lock().unwrap().remove(&id) {
    let _ = sender.send(body);
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::mcp_stdio::send;
  use std::io::Read;

  fn raw(port: u16, request: &str) -> String {
    let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).unwrap();
    stream.write_all(request.as_bytes()).unwrap();
    let mut answer = String::new();
    let _ = stream.read_to_string(&mut answer);
    answer
  }

  fn echo() -> Server {
    let handler: Handler = Arc::new(|m| (m != "nada").then(|| if m == "aviso" { String::new() } else { m }));
    Server::open(0, "clave".into(), handler).unwrap()
  }

  #[test]
  fn solo_entra_quien_tiene_la_clave() {
    let server = echo();
    let post = |extra: &str| raw(server.port, &format!("POST /mcp HTTP/1.1\r\n{extra}Content-Length: 2\r\n\r\nok"));
    assert!(post("").contains("401"));
    assert!(post("Authorization: Bearer otra\r\n").contains("401"));
    assert!(post("Authorization: Bearer clave\r\nOrigin: https://malo.example\r\n").contains("403"));
    assert!(post("Authorization: Bearer clave\r\n").ends_with("\r\n\r\nok"));
    let get = raw(server.port, "GET /mcp HTTP/1.1\r\nAuthorization: Bearer clave\r\n\r\n");
    assert!(get.contains("405"));
  }

  #[test]
  fn el_puente_pasa_los_mensajes() {
    let server = echo();
    let big = "ñ".repeat(2_000_000);
    assert_eq!(send(server.port, "clave", &big).unwrap(), big);
    assert_eq!(send(server.port, "clave", "aviso").unwrap(), "");
    assert!(send(server.port, "clave", "nada").is_err());
    assert!(send(server.port, "otra", "hola").is_err());
  }

  #[test]
  fn al_parar_se_cierra_el_puerto() {
    let server = echo();
    let port = server.port;
    drop(server);
    assert!(TcpStream::connect((Ipv4Addr::LOCALHOST, port)).is_err());
  }
}
