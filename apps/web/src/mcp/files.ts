// Los archivos del equipo que usa la IA. Qué se puede leer y escribir lo decide Rust (mcp_files.rs).
import { callDesktop } from "@utils/desktop";
import { ToolError } from "./app";

// Rust manda los fallos como texto, ya escrito para la IA
const explain = (error: unknown): never => {
  throw new ToolError(typeof error === "string" ? error : "No se pudo usar el archivo.");
};

export async function readImageFile(path: string): Promise<Blob> {
  const bytes = await callDesktop<ArrayBuffer>("mcp_read_image", { path }).catch(explain);
  // Un SVG hay que decirlo; los demás los reconoce el navegador
  return new Blob([bytes], { type: /\.svg$/i.test(path) ? "image/svg+xml" : "" });
}

/** Sola, o como data:image/png;base64,... */
export function imageFromBase64(data: string): Blob {
  const [, type = "", body] = /^(?:data:([^;,]*)[^,]*;base64,)?([\s\S]*)$/.exec(data.trim())!;
  try {
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    // Un SVG hay que decirlo, y sin cabecera puede no venir dicho
    const isSvg = type.startsWith("image/svg") || /^\s*(<\?xml|<svg)/.test(new TextDecoder().decode(bytes.subarray(0, 200)));
    return new Blob([bytes], { type: isSvg ? "image/svg+xml" : "" });
  } catch {
    throw new ToolError("«data» no es base64 válido.");
  }
}

/** Devuelve dónde quedó */
export async function writeExport(path: string, file: Blob): Promise<string> {
  // Una cabecera solo admite ASCII: "ñ" → "\u00f1"
  const header = JSON.stringify(path).replace(
    /[^ -~]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  const bytes = new Uint8Array(await file.arrayBuffer());
  return callDesktop<string>("mcp_write_export", bytes, { headers: { path: header } }).catch(explain);
}
