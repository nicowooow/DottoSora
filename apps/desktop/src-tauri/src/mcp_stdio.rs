// `dottosora --mcp`: puente para las IA que no saben conectarse por HTTP, como
// Claude Desktop. Ellas abren este programa y le escriben; aquí se pasa cada
// línea a la app, que tiene que estar abierta con el MCP iniciado.
use serde_json::{Value, json};
use std::io::{self, BufRead, ErrorKind, Read, Write};
use std::net::{Ipv4Addr, TcpStream};
use std::time::{Duration, Instant};

use crate::mcp_server::PORT;

/// Claude Desktop lo abre al arrancar: da tiempo a pulsar "Iniciar MCP"
const WAIT_FOR_APP: Duration = Duration::from_secs(45);

/// Manda un mensaje a la app y devuelve su respuesta ("" = no lleva)
pub fn send(port: u16, token: &str, message: &str) -> io::Result<String> {
  let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, port))?;
  stream.set_read_timeout(Some(Duration::from_secs(60)))?;
  write!(
    stream,
    "POST /mcp HTTP/1.1\r\n\
     Host: 127.0.0.1\r\n\
     Authorization: Bearer {token}\r\n\
     Content-Type: application/json\r\n\
     Content-Length: {}\r\n\r\n{message}",
    message.len()
  )?;
  let mut answer = String::new();
  stream.read_to_string(&mut answer)?;
  match answer.split_once("\r\n\r\n") {
    Some((head, body)) if head.starts_with("HTTP/1.1 20") => Ok(body.to_string()),
    Some((head, _)) if head.starts_with("HTTP/1.1 401") => Err(ErrorKind::PermissionDenied.into()),
    _ => Err(ErrorKind::InvalidData.into()),
  }
}

pub fn run() {
  let token = std::env::var("DOTTOSORA_TOKEN").unwrap_or_default();
  let mut out = io::stdout();
  for line in io::stdin().lock().lines() {
    let Ok(line) = line else { return };
    if line.trim().is_empty() {
      continue;
    }
    let message: Value = serde_json::from_str(&line).unwrap_or_default();
    let started = Instant::now();
    let answer = loop {
      match send(PORT, &token, &line) {
        Err(e)
          if e.kind() == ErrorKind::ConnectionRefused
            && message["method"] == "initialize"
            && started.elapsed() < WAIT_FOR_APP =>
        {
          std::thread::sleep(Duration::from_secs(1));
        }
        other => break other,
      }
    };
    let text = match answer {
      Ok(text) => text,
      // Un aviso no espera respuesta
      Err(_) if message["id"].is_null() => continue,
      Err(e) => {
        let reason = match e.kind() {
          ErrorKind::ConnectionRefused => "Abre DottoSora y pulsa «Iniciar MCP» en el inicio.",
          ErrorKind::PermissionDenied => "La clave no es la de DottoSora: copia otra vez la configuración.",
          _ => "DottoSora no contestó.",
        };
        json!({ "jsonrpc": "2.0", "id": message["id"], "error": { "code": -32000, "message": reason } })
          .to_string()
      }
    };
    if !text.is_empty() && (writeln!(out, "{text}").is_err() || out.flush().is_err()) {
      return; // la IA se cerró
    }
  }
}
