// Script que Cargo ejecuta ANTES de compilar: prepara la config de Tauri
// (lee tauri.conf.json, iconos, permisos). Normalmente no se toca.
fn main() {
  tauri_build::build()
}
