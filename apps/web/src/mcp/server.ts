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
