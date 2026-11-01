// Punto de entrada del ejecutable de escritorio.
// Solo llama a `run()` de lib.rs, donde está la configuración real.

// En Windows evita que se abra una consola negra extra en la versión final (release).
// ¡NO BORRAR!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  dottosora_lib::run();
}
