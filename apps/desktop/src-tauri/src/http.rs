// Lo mínimo de HTTP para hablar con programas de este mismo equipo.
// Lo usan "Traer de la web" (web_bridge.rs) y el MCP (mcp_server.rs).
use std::io::{self, ErrorKind, Read};
use std::net::TcpStream;

const MAX_HEAD: usize = 16 * 1024;

pub struct Head {
  text: String,
  /// Lo que llegó ya del cuerpo
  rest: Vec<u8>,
}

impl Head {
  /// "POST /ruta HTTP/1.1"
  pub fn first(&self) -> &str {
    self.text.split("\r\n").next().unwrap_or_default()
  }

  pub fn header(&self, name: &str) -> Option<&str> {
    self.text.split("\r\n").skip(1).find_map(|line| {
      let (key, value) = line.split_once(':')?;
      key.eq_ignore_ascii_case(name).then(|| value.trim())
    })
  }

  /// Lo que mide el cuerpo; None = no lo dice o pasa de max
  pub fn body_length(&self, max: usize) -> Option<usize> {
    let length = self.header("content-length")?.parse().ok()?;
    (length <= max && length >= self.rest.len()).then_some(length)
  }
}

/// Error si se corta a medias o es demasiado larga
pub fn read_head(stream: &mut TcpStream) -> io::Result<Head> {
  let mut data = Vec::new();
  let mut chunk = [0u8; 8192];
  loop {
    if let Some(at) = data.windows(4).position(|w| w == b"\r\n\r\n") {
      let rest = data.split_off(at + 4);
      data.truncate(at);
      return Ok(Head { text: String::from_utf8_lossy(&data).into_owned(), rest });
    }
    if data.len() > MAX_HEAD {
      return Err(ErrorKind::InvalidData.into());
    }
    match stream.read(&mut chunk)? {
      0 => return Err(ErrorKind::UnexpectedEof.into()),
      n => data.extend_from_slice(&chunk[..n]),
    }
  }
}

/// Error si llega menos de lo que decía la cabecera
pub fn read_body(stream: &mut TcpStream, head: Head, length: usize) -> io::Result<Vec<u8>> {
  let mut body = head.rest;
  let missing = (length - body.len()) as u64;
  stream.take(missing).read_to_end(&mut body)?;
  if body.len() == length { Ok(body) } else { Err(ErrorKind::UnexpectedEof.into()) }
}
