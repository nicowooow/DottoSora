// Los archivos que la IA puede leer y crear con el MCP: solo imágenes (y PDF al
// exportar), solo en los discos de este equipo, y nunca encima de otro archivo.
use std::fs::{self, OpenOptions};
use std::io::{ErrorKind, Write};
use std::path::{Component, Path, PathBuf, Prefix};
use tauri::Manager;
use tauri::ipc::{InvokeBody, Request, Response};

const IMAGES: [&str; 8] = ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif", "svg"];
const EXPORTS: [&str; 6] = ["png", "jpg", "jpeg", "webp", "pdf", "svg"];
const MAX_IMAGE: u64 = 50 * 1024 * 1024;

/// Los fallos los lee la IA: dicen qué arreglar
#[tauri::command]
pub async fn mcp_read_image(path: String) -> Result<Response, String> {
  tauri::async_runtime::spawn_blocking(move || read_image(Path::new(&path)))
    .await
    .map_err(|e| e.to_string())?
    .map(Response::new)
}

/// El cuerpo son los bytes del archivo, y la cabecera "path" la ruta en JSON.
/// Devuelve dónde quedó
#[tauri::command]
pub async fn mcp_write_export(app: tauri::AppHandle, request: Request<'_>) -> Result<String, String> {
  let InvokeBody::Raw(bytes) = request.body() else {
    return Err("No llegó el archivo.".into());
  };
  let bytes = bytes.clone();
  let path: PathBuf = request
    .headers()
    .get("path")
    .and_then(|p| serde_json::from_slice(p.as_bytes()).ok())
    .ok_or("Falta la ruta.")?;
  // Solo un nombre: a Descargas, como al exportar a mano
  let path = if path.components().count() == 1 && path.file_name().is_some() {
    app.path().download_dir().map_err(|e| e.to_string())?.join(path)
  } else {
    path
  };
  tauri::async_runtime::spawn_blocking(move || write_export(&path, &bytes).map(|()| path.display().to_string()))
    .await
    .map_err(|e| e.to_string())?
}

fn read_image(path: &Path) -> Result<Vec<u8>, String> {
  check(path, &IMAGES)?;
  let info = fs::metadata(path).map_err(|e| reason(&e, path))?;
  if !info.is_file() {
    return Err(format!("«{}» no es un archivo.", path.display()));
  }
  if info.len() > MAX_IMAGE {
    return Err("La imagen pesa más de 50 MB.".into());
  }
  fs::read(path).map_err(|e| reason(&e, path))
}

fn write_export(path: &Path, bytes: &[u8]) -> Result<(), String> {
  check(path, &EXPORTS)?;
  // create_new: si ya hay uno, falla
  let mut file = OpenOptions::new().write(true).create_new(true).open(path).map_err(|e| reason(&e, path))?;
  file.write_all(bytes).map_err(|e| {
    let _ = fs::remove_file(path); // no dejar uno a medias
    reason(&e, path)
  })
}

fn check(path: &Path, extensions: &[&str]) -> Result<(), String> {
  // Una ruta de red (\\equipo\carpeta) mandaría la sesión de Windows a ese equipo
  let local = match path.components().next() {
    Some(Component::Prefix(prefix)) => matches!(prefix.kind(), Prefix::Disk(_)),
    _ => cfg!(not(windows)),
  };
  if !path.is_absolute() || !local {
    return Err("La ruta tiene que ser completa y de este equipo, como C:\\Users\\ana\\foto.png.".into());
  }
  // "programa.exe:foto.png" escribiría dentro de programa.exe
  let hidden = path.file_name().is_some_and(|name| name.to_string_lossy().contains(':'));
  let extension = path.extension().unwrap_or_default().to_string_lossy().to_lowercase();
  if hidden || !extensions.contains(&extension.as_str()) {
    return Err(format!("El archivo tiene que ser uno de estos: {}.", extensions.join(", ")));
  }
  Ok(())
}

fn reason(error: &std::io::Error, path: &Path) -> String {
  let path = path.display();
  match error.kind() {
    ErrorKind::NotFound => format!("No existe «{path}»."),
    ErrorKind::AlreadyExists => format!("Ya hay un archivo en «{path}»: usa otro nombre."),
    ErrorKind::PermissionDenied => format!("Windows no deja usar «{path}»."),
    _ => format!("No se pudo usar «{path}»: {error}"),
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn no_pisa_ningun_archivo() {
    let path = std::env::temp_dir().join(format!("dottosora-ñ-{}.png", std::process::id()));
    let _ = fs::remove_file(&path);
    write_export(&path, b"uno").unwrap();
    assert!(write_export(&path, b"dos").unwrap_err().contains("Ya hay"));
    assert_eq!(read_image(&path).unwrap(), b"uno");
    fs::remove_file(&path).unwrap();
    assert!(read_image(&path).unwrap_err().contains("No existe"));
  }

  #[cfg(windows)]
  #[test]
  fn solo_imagenes_de_este_equipo() {
    for path in [
      r"\\malo\c\foto.png", r"\\?\UNC\malo\c\foto.png", r"\\.\C:\foto.png", "//malo/c/foto.png",
      "foto.png", r"C:foto.png", r"\foto.png",
      r"C:\claves.txt", r"C:\foto", r"C:\programa.exe:foto.png",
    ] {
      assert!(check(Path::new(path), &IMAGES).is_err(), "{path}");
    }
    assert!(check(Path::new(r"C:\mis fotos\Año.PNG"), &IMAGES).is_ok());
    assert!(check(Path::new("C:/fotos/a.jpg"), &IMAGES).is_ok());
  }
}
