// Iniciar y parar el MCP. Quien escucha es Rust (mcp_server.rs): aquí llegan los mensajes.
import { useSyncExternalStore } from "react";
import { callDesktop, isDesktop, listenDesktop } from "@utils/desktop";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";
import { handleMessage } from "./server";

type Info = { url: string; exe: string };
type State = {
  /** null = parado */
  info: Info | null;
  /** La última IA que se conectó */
  client: string | null;
  error: string | null;
};

const TOKEN_KEY = "dottosora:mcp-token";
let memoryToken: string | null = null;

/** Siempre la misma: la IA se configura una sola vez */
export function mcpToken(): string {
  try {
    const saved = readLocalStorage(TOKEN_KEY);
    if (saved) return saved;
    const token = crypto.randomUUID();
    saveLocalStorage(TOKEN_KEY, token);
    return token;
  } catch {
    return (memoryToken ??= crypto.randomUUID()); // localStorage bloqueado
  }
}

let state: State = { info: null, client: null, error: null };
const listeners = new Set<() => void>();
const update = (change: Partial<State>) => {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
};

export const useMcp = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );

export async function startMcp() {
  try {
    update({ info: await callDesktop<Info>("mcp_start", { token: mcpToken() }), error: null });
  } catch (error) {
    update({
      error: error === "ocupado"
        ? "Otro programa está usando su puerto. ¿Tienes DottoSora abierta dos veces?"
        : "No se pudo iniciar.",
    });
  }
}

export async function stopMcp() {
  try {
    await callDesktop("mcp_stop");
    update({ info: null, client: null, error: null });
  } catch {
    update({ error: "No se pudo parar." });
  }
}

// De uno en uno: dos cambios a la vez se pisarían
let queue = Promise.resolve();

if (isDesktop) {
  void listenDesktop<{ id: number; body: string }>("mcp-request", ({ id, body }) => {
    queue = queue.then(async () => {
      const answer = await handleMessage(body, (client) => update({ client }));
      await callDesktop("mcp_answer", { id, body: answer });
    }).catch(console.error);
  });
  // Al recargar la página, el servidor sigue como estaba
  callDesktop<Info | null>("mcp_status").then((info) => update({ info }), () => {});
}
