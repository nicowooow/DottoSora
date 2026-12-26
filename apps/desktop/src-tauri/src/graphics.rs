// Pedir la gráfica dedicada. Windows da a la ventana la integrada, y solo se puede
// cambiar antes de crearla: por eso lo elegido en Ajustes se guarda en un archivo.
use std::{
  env, fs, io,
  path::{Path, PathBuf},
  thread,
  time::Duration,
};

const ARGUMENTS: &str = "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS";
const DEDICATED: &str = "--force_high_performance_gpu";

/// En la carpeta de la app. Existe = se eligió el procesador
const UNWANTED: &str = "sin-dedicada";
/// Existe = la última vez se abrió con la dedicada
const IN_USE: &str = "dedicada-en-uso";

fn folder(variable: &str) -> Option<PathBuf> {
  Some(PathBuf::from(env::var_os(variable)?).join("com.nicowooow.dottosora"))
}

/// Antes de crear la ventana. Sin gráfica dedicada no cambia nada
pub fn prepare() {
  if !cfg!(windows) {
    return;
  }
  let Some(folder) = folder("APPDATA") else { return };
  let mut dedicated = !folder.join(UNWANTED).exists();
  let before = folder.join(IN_USE).exists();
  if dedicated != before {
    // Todas las ventanas abiertas tienen que pedir lo mismo: si no, la nueva no se abre
    if still_open() {
      dedicated = before;
    } else if mark(&folder.join(IN_USE), dedicated).is_err() {
      return; // sin poder apuntarlo, la siguiente ventana no sabría qué pedir
    }
  }
  if dedicated {
    let arguments = with_dedicated(env::var(ARGUMENTS).ok());
    // SAFETY: al arrancar, cuando todavía no hay más hilos
    unsafe { env::set_var(ARGUMENTS, arguments) };
  }
}

/// ¿Hay otra ventana? Si se acaba de cerrar, el navegador tarda un momento en irse
fn still_open() -> bool {
  // Lo crea WebView2 al abrirse y lo borra al cerrarse
  let Some(lock) = folder("LOCALAPPDATA").map(|f| f.join("EBWebView").join("lockfile")) else {
    return false;
  };
  for _ in 0..30 {
    if !lock.exists() {
      return false;
    }
    thread::sleep(Duration::from_millis(100));
  }
  true
}

/// Crea o borra un archivo vacío
fn mark(file: &Path, exists: bool) -> io::Result<()> {
  if exists {
    file.parent().map_or(Ok(()), fs::create_dir_all)?;
    return fs::write(file, "");
  }
  match fs::remove_file(file) {
    Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
    done => done,
  }
}

fn with_dedicated(current: Option<String>) -> String {
  match current {
    Some(c) if !c.is_empty() => format!("{c} {DEDICATED}"),
    _ => DEDICATED.to_string(),
  }
}

/// Vale a partir de la próxima vez que se abra
#[tauri::command]
pub fn set_dedicated_graphics(on: bool) -> Result<(), String> {
  let Some(folder) = folder("APPDATA") else { return Ok(()) };
  mark(&folder.join(UNWANTED), !on).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
  use super::with_dedicated;

  #[test]
  fn respeta_lo_que_ya_habia() {
    assert_eq!(with_dedicated(None), "--force_high_performance_gpu");
    assert_eq!(with_dedicated(Some("--otro".into())), "--otro --force_high_performance_gpu");
  }
}
