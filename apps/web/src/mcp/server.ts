// El protocolo MCP (JSON-RPC): entiende cada mensaje y contesta.
// https://modelcontextprotocol.io
import { callTool, TOOL_LIST } from "./tools";
import type { Args } from "./values";

/** La primera es la que se ofrece si la IA pide una que no está */
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const INSTRUCTIONS = [
  "DottoSora es una app de dibujo. Lo que dibujes aparece en el momento en la pantalla de la persona.",
  "Empieza con get_status. Dibuja con draw (Canvas y Vectorial) o draw_pixels (Pixel Art), mira el resultado con view_drawing y corrige lo que haga falta.",
  "Pon lo tuyo en una capa con nombre («layer») para no mezclarlo con lo de la persona, y no cambies ni quites lo suyo si no lo pide.",
  "Escribe poco: en draw, lo que se repite va en defaults; las gráficas, listas de puntos, títulos y tarjetas tienen su propio tipo (plot, points, heading, card).",
  "draw solo dice cuántos ha dibujado y la zona que ocupan. Con verbose: true da el id y la box de cada uno. Para párrafos, usa maxWidth.",
  "La persona guarda piezas para reutilizarlas (list_pieces): si alguna sirve para lo que pide, úsala en vez de dibujarla otra vez.",
  "La persona puede cambiar de dibujo en cualquier momento: pasa drawingId (el id de get_status) y no dibujarás en otro por error.",
  "Para juntar varios dibujos en uno: copy_elements. No los leas ni los redibujes.",
  "Para usar un dibujo de plantilla: duplicate_drawing y open_drawing. Ordena con create_folder y move_drawing.",
  "Pon fotos o imágenes con insert_image, y saca el dibujo a un archivo (PNG, PDF...) con export_drawing.",
  "Guarda con save_drawing cuando la persona quiera conservarlo.",
].join("\n");

type Message = { id?: string | number | null; method?: string; params?: Args };

const reply = (id: Message["id"], body: Record<string, unknown>) =>
  JSON.stringify({ jsonrpc: "2.0", id: id ?? null, ...body });
const fail = (id: Message["id"], code: number, message: string) => reply(id, { error: { code, message } });

/** Devuelve la respuesta, o "" si el mensaje no lleva. onClient: qué IA se ha conectado */
export async function handleMessage(body: string, onClient: (name: string) => void): Promise<string> {
  let message: Message;
  try {
    message = JSON.parse(body);
  } catch {
    return fail(null, -32700, "JSON no válido");
  }
  if (typeof message !== "object" || message === null || Array.isArray(message)) {
    return fail(null, -32600, "Se espera un solo mensaje");
  }
  const { id, method, params = {} } = message;
  if (id == null || !method) return ""; // un aviso

  switch (method) {
    case "initialize": {
      const client = params.clientInfo as { title?: unknown; name?: unknown } | undefined;
      onClient(String(client?.title ?? client?.name ?? "una IA").slice(0, 60));
      const asked = String(params.protocolVersion);
      return reply(id, {
        result: {
          protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
          capabilities: { tools: {} },
          serverInfo: { name: "dottosora", title: "DottoSora", version: "0.1.0" },
          instructions: INSTRUCTIONS,
        },
      });
    }
    case "ping":
      return reply(id, { result: {} });
    case "tools/list":
      return reply(id, { result: { tools: TOOL_LIST } });
    case "tools/call": {
      const result = await callTool(params.name, (params.arguments ?? {}) as Args);
      return result ? reply(id, { result }) : fail(id, -32602, `No existe la herramienta ${String(params.name)}`);
    }
    default:
      return fail(id, -32601, `No se admite ${method}`);
  }
}
