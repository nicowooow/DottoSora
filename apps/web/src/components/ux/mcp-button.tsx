// En el inicio de la app de escritorio: iniciar el MCP y cómo conectar una IA.
import { useState } from "react";
import { mcpToken, startMcp, stopMcp, useMcp } from "@/mcp/connection";
import { useBusy } from "@utils/use-busy";
import Dialog from "./dialog";

const button = "dialog-box clic-btn px-4 py-2.5 cursor-pointer";
const primary = `${button} [--dialog-bg:var(--color-deep)] [--dialog-border:var(--color-ocean)]`;

type Way = { name: string; steps: string; text: (url: string, exe: string, token: string) => string };

const config = (server: unknown) => JSON.stringify({ mcpServers: { dottosora: server } }, null, 2);

const WAYS: Way[] = [
  {
    name: "Claude Code",
    steps: "Pega esto en una terminal. Solo hace falta una vez; después abre Claude Code.",
    text: (url, _, token) =>
      `claude mcp add --scope user --transport http dottosora ${url} --header "Authorization: Bearer ${token}"`,
  },
  {
    name: "Claude Desktop",
    steps:
      "En Claude: Ajustes → Desarrollador → Editar configuración. Pega esto en el archivo, guárdalo y vuelve a abrir Claude. Si ya tienes otros en «mcpServers», añade solo la parte de «dottosora».",
    text: (_, exe, token) => config({ command: exe, args: ["--mcp"], env: { DOTTOSORA_TOKEN: token } }),
  },
  {
    name: "Cursor y otras",
    steps: "Pega esto en su configuración de MCP (en Cursor, el archivo .cursor/mcp.json de tu carpeta de usuario).",
    text: (url, _, token) => config({ url, headers: { Authorization: `Bearer ${token}` } }),
  },
];

export default function McpButton() {
  const { info, client, error } = useMcp();
  const [open, setOpen] = useState(false);
  const [busy, run] = useBusy();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="dialog-box [--px-corner:3px] [--px-border:2px] clic-btn px-3.5 py-2 text-sm cursor-pointer flex items-center gap-2"
      >
        <span aria-hidden="true" className={`size-2 ${info ? "bg-ok" : "bg-ocean"}`} />
        {info ? "MCP iniciado" : "Conectar con una IA (MCP)"}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Conectar con una IA"
        className="m-auto bg-transparent text-fg backdrop:bg-abyss/70 w-[min(38rem,calc(100vw-2rem))]"
      >
        {info ? (
          <>
            <p role="status">
              <span className="text-ok">MCP iniciado.</span>{" "}
              {client ? <>Conectada: <span className="text-ice">{client}</span></> : "Esperando a una IA."}
            </p>
            <Connect url={info.url} exe={info.exe} />
            <div>
              <button type="button" aria-busy={busy} onClick={() => void run(stopMcp)} className={button}>{busy ? "Parando…" : "Parar MCP"}</button>
            </div>
          </>
        ) : (
          <>
            <p>
              Con el MCP iniciado, una IA como Claude puede ver tus dibujos y dibujar en el que
              tengas abierto. Lo ves en el momento y lo deshaces con Ctrl+Z.
            </p>
            <p className="text-sm text-muted">
              Puede abrir, crear, cambiar y guardar dibujos, pero no borrarlos. Solo entra quien tenga tu
              clave, desde este equipo, y se para al cerrar la app. Lo que la IA mire se envía al
              servicio de esa IA.
            </p>
            <div>
              <button type="button" aria-busy={busy} onClick={() => void run(startMcp)} className={primary}>{busy ? "Iniciando…" : "Iniciar MCP"}</button>
            </div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
      </Dialog>
    </>
  );
}

function Connect({ url, exe }: { url: string; exe: string }) {
  const [way, setWay] = useState(WAYS[0]);
  const [copied, setCopied] = useState<"yes" | "error" | null>(null);
  const text = way.text(url, exe, mcpToken());
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied("yes"), () => setCopied("error"));
  return (
    <>
      <div role="group" aria-label="Qué IA usas" className="flex flex-wrap gap-2">
        {WAYS.map((w) => (
          <button
            key={w.name}
            type="button"
            aria-pressed={w === way}
            onClick={() => {
              setWay(w);
              setCopied(null);
            }}
            className={`dialog-box [--px-corner:3px] [--px-border:2px] clic-btn px-3 py-1.5 text-sm cursor-pointer ${w === way ? "text-ice [--dialog-bg:var(--color-deep)]" : ""}`}
          >
            {w.name}
          </button>
        ))}
      </div>
      <p className="text-sm">{way.steps}</p>
      <pre className="max-h-48 overflow-auto p-3 bg-night border-2 border-deep text-ice font-victor text-sm whitespace-pre-wrap break-all select-text">
        {text}
      </pre>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void copy()} className={primary}>
          {copied === "yes" ? "Copiado" : "Copiar"}
        </button>
        <p role="status" className="text-sm text-muted">
          {copied === "error" ? "No se pudo copiar: selecciónalo y pulsa Ctrl+C." : "Lleva tu clave: no lo compartas."}
        </p>
      </div>
    </>
  );
}
