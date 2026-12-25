// La app de escritorio (Tauri) es esta misma web dentro de una ventana.
// window.__TAURI__ solo existe ahí ("withGlobalTauri" en tauri.conf.json).
type Tauri = {
  core: { invoke: <T>(command: string, args?: Record<string, unknown>) => Promise<T> };
  event: { listen: <T>(event: string, handler: (e: { payload: T }) => void) => Promise<() => void> };
};

const tauri = (window as { __TAURI__?: Tauri }).__TAURI__;

export const isDesktop = tauri !== undefined;

/** Llama a una función de Rust (apps/desktop/src-tauri/src) */
export const callDesktop = <T>(command: string, args?: Record<string, unknown>): Promise<T> =>
  tauri ? tauri.core.invoke<T>(command, args) : Promise.reject(new Error("no es la app"));

/** Escucha lo que manda Rust. Devuelve cómo dejar de escuchar */
export const listenDesktop = <T>(event: string, handler: (payload: T) => void) =>
  tauri ? tauri.event.listen<T>(event, (e) => handler(e.payload)) : Promise.reject(new Error("no es la app"));
