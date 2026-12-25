// Recibe los dibujos que tiene DottoSora en el navegador de este mismo equipo.
//
// La app no puede leer lo que guarda el navegador, así que es la página quien lo
// manda: aquí se abre un servidor mínimo que espera UN envío y se cierra.
//   - Solo escucha en 127.0.0.1: desde otro equipo no se puede llegar a él.
//   - Solo acepta a quien traiga la clave de esta vez y venga de la web de DottoSora.
use std::io::{self, ErrorKind, Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

const MAX_HEAD: usize = 16 * 1024;
const MAX_BODY: usize = 1024 * 1024 * 1024;
/// El navegador abre a veces conexiones que no usa: no se espera mucho por ellas
const HEAD_TIMEOUT: Duration = Duration::from_secs(2);
const BODY_TIMEOUT: Duration = Duration::from_secs(30);

#[derive(Debug, PartialEq)]
pub enum WaitError {
  Cancelled,
  Timeout,
  Io(String),
}

pub struct WebBridge {
  listener: TcpListener,
  port: u16,
  token: String,
  /// De dónde tiene que venir, ej. "http://localhost:5173"
  origin: String,
  stop: Arc<AtomicBool>,
}

impl WebBridge {
  pub fn open(token: String, origin: String) -> io::Result<Self> {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))?; // 0 = uno libre
    listener.set_nonblocking(true)?;
    let port = listener.local_addr()?.port();
    Ok(Self { listener, port, token, origin, stop: Arc::default() })
  }

  pub fn port(&self) -> u16 {
    self.port
  }

  /// Ponerlo a true cancela la espera
  pub fn stop_handle(&self) -> Arc<AtomicBool> {
    self.stop.clone()
  }

  /// Bloquea hasta recibir el envío. Al volver, el puerto queda cerrado
  pub fn wait(self, timeout: Duration) -> Result<Vec<u8>, WaitError> {
    let end = Instant::now() + timeout;
    loop {
      if self.stop.load(Ordering::Relaxed) {
        return Err(WaitError::Cancelled);
      }
      if Instant::now() > end {
        return Err(WaitError::Timeout);
      }
      match self.listener.accept() {
        // Una conexión mala no estropea la espera: se sigue con la siguiente
        Ok((stream, _)) => {
          if let Ok(Some(body)) = self.serve(stream) {
            return Ok(body);
          }
        }
        Err(e) if e.kind() == ErrorKind::WouldBlock => {
          std::thread::sleep(Duration::from_millis(50));
        }
        Err(e) => return Err(WaitError::Io(e.to_string())),
      }
    }
  }

  fn serve(&self, mut stream: TcpStream) -> io::Result<Option<Vec<u8>>> {
    stream.set_nonblocking(false)?;
    stream.set_read_timeout(Some(HEAD_TIMEOUT))?;
    stream.set_write_timeout(Some(HEAD_TIMEOUT))?;

    let mut data = Vec::new();
    let mut chunk = [0u8; 8192];
    let head_end = loop {
      if let Some(at) = data.windows(4).position(|w| w == b"\r\n\r\n") {
        break at;
      }
      if data.len() > MAX_HEAD {
        return self.answer(&mut stream, "431 Request Header Fields Too Large");
      }
      match stream.read(&mut chunk)? {
        0 => return Ok(None),
        n => data.extend_from_slice(&chunk[..n]),
      }
    };
    let mut body = data.split_off(head_end + 4);
    let head = String::from_utf8_lossy(&data).into_owned();
    let mut lines = head.split("\r\n");
    let first = lines.next().unwrap_or_default();
    let header = |name: &str| {
      head.split("\r\n").skip(1).find_map(|line| {
        let (key, value) = line.split_once(':')?;
        key.eq_ignore_ascii_case(name).then(|| value.trim())
      })
    };

    if header("origin") != Some(self.origin.as_str()) {
      return self.answer(&mut stream, "403 Forbidden");
    }
    // El navegador pregunta antes si puede enviar
    if first.starts_with("OPTIONS ") {
      return self.answer(&mut stream, "204 No Content");
    }
    if first.split(' ').take(2).ne(["POST", &format!("/{}", self.token)]) {
      return self.answer(&mut stream, "403 Forbidden");
    }
    let length = match header("content-length").and_then(|v| v.parse::<usize>().ok()) {
      Some(n) if n <= MAX_BODY && n >= body.len() => n,
      _ => return self.answer(&mut stream, "413 Content Too Large"),
    };

    stream.set_read_timeout(Some(BODY_TIMEOUT))?;
    let missing = (length - body.len()) as u64;
    (&mut stream).take(missing).read_to_end(&mut body)?;
    if body.len() != length {
      return Ok(None); // se cortó a medias: puede volver a enviarlo
    }
    self.answer(&mut stream, "200 OK")?;
    Ok(Some(body))
  }

  fn answer(&self, stream: &mut TcpStream, status: &str) -> io::Result<Option<Vec<u8>>> {
    write!(
      stream,
      "HTTP/1.1 {status}\r\n\
       Access-Control-Allow-Origin: {}\r\n\
       Access-Control-Allow-Methods: POST\r\n\
       Access-Control-Allow-Private-Network: true\r\n\
       Vary: Origin\r\n\
       Content-Length: 0\r\n\
       Connection: close\r\n\r\n",
      self.origin
    )?;
    stream.flush()?;
    Ok(None)
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  const ORIGIN: &str = "http://localhost:5173";

  fn send(port: u16, request: &str) -> String {
    let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).unwrap();
    stream.write_all(request.as_bytes()).unwrap();
    let mut answer = String::new();
    let _ = stream.read_to_string(&mut answer);
    answer
  }

  fn post(token: &str, origin: &str, body: &str) -> String {
    format!(
      "POST /{token} HTTP/1.1\r\nOrigin: {origin}\r\nContent-Length: {}\r\n\r\n{body}",
      body.len()
    )
  }

  #[test]
  fn only_accepts_the_right_token_and_origin() {
    let bridge = WebBridge::open("clave".into(), ORIGIN.into()).unwrap();
    let port = bridge.port();
    let waiting = std::thread::spawn(move || bridge.wait(Duration::from_secs(10)));
    assert!(send(port, &post("otra", ORIGIN, "x")).contains("403"));
    assert!(send(port, &post("clave", "https://malo.example", "x")).contains("403"));
    assert!(send(port, "OPTIONS /clave HTTP/1.1\r\nOrigin: http://localhost:5173\r\n\r\n").contains("204"));
    let big = "ñ".repeat(3_000_000);
    assert!(send(port, &post("clave", ORIGIN, &big)).contains("200"));
    assert_eq!(waiting.join().unwrap().unwrap(), big.as_bytes());
    assert!(TcpStream::connect((Ipv4Addr::LOCALHOST, port)).is_err()); // cerrado
  }

  #[test]
  fn can_be_cancelled_and_times_out() {
    let bridge = WebBridge::open("clave".into(), ORIGIN.into()).unwrap();
    let stop = bridge.stop_handle();
    let waiting = std::thread::spawn(move || bridge.wait(Duration::from_secs(10)));
    stop.store(true, Ordering::Relaxed);
    assert_eq!(waiting.join().unwrap(), Err(WaitError::Cancelled));

    let bridge = WebBridge::open("clave".into(), ORIGIN.into()).unwrap();
    assert_eq!(bridge.wait(Duration::from_millis(120)), Err(WaitError::Timeout));
  }
}
