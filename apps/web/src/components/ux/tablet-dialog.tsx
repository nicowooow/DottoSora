// Hay una tableta conectada, pero sus trazos llegan como de ratón (sin presión):
// pide activar Windows Ink y deja probar el lápiz ahí mismo.
// Solo en la app de escritorio: un navegador no puede ver qué hay conectado.
import { useEffect, useState, type PointerEvent } from "react";
import { callDesktop, isDesktop } from "@utils/desktop";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";
import Dialog from "./dialog";

const button = "dialog-box clic-btn px-4 py-2.5 cursor-pointer";

const MUTED_KEY = "dottosora:tablet-notice";
const isMuted = () => {
  try {
    return readLocalStorage(MUTED_KEY) === "off";
  } catch {
    return false; // localStorage bloqueado
  }
};

// Una vez cada vez que se abre la app, y no por cada dibujo
let penSeen = false;
let asked = false;

/** enabled: la herramienta activa dibuja a mano */
export default function TabletDialog({ enabled }: { enabled: boolean }) {
  /** El programa de la tableta ("" = no se sabe cuál); null = cerrado */
  const [program, setProgram] = useState<string | null>(null);

  useEffect(() => {
    if (!isDesktop || !enabled) return;
    const onDown = (e: globalThis.PointerEvent) => {
      if (e.pointerType === "pen") penSeen = true;
    };
    // Al soltar: abrirlo a medio trazo lo cortaría
    const onUp = async (e: globalThis.PointerEvent) => {
      if (penSeen || asked || e.pointerType !== "mouse" || e.button !== 0) return;
      if (!(e.target instanceof HTMLCanvasElement) || isMuted()) return;
      asked = true;
      setProgram(await callDesktop<string | null>("tablet_connected").catch(() => null));
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [enabled]);

  const close = () => setProgram(null);
  const mute = () => {
    close();
    try {
      saveLocalStorage(MUTED_KEY, "off");
    } catch {
      // localStorage bloqueado: vale hasta cerrar la app
    }
  };

  return (
    <Dialog
      open={program !== null}
      dismissible={false} // sin botón "cerrar": ya está el suyo
      onClose={close}
      onEscape={close}
      title="Tu tableta no manda la presión"
      className="m-auto bg-transparent text-fg backdrop:bg-abyss/70 w-[min(34rem,calc(100vw-2rem))]"
    >
      <p>
        Hay una tableta conectada, pero el lápiz llega como si fuera un ratón.
        Para que el grosor cambie al apretar, activa Windows Ink:
      </p>
      <ol className="list-decimal pl-6 flex flex-col gap-1">
        <li>
          Abre el programa de tu tableta
          {program && <> (<span className="text-ice">{program}</span>)</>}.
        </li>
        <li>En los ajustes del lápiz, activa <span className="text-ice">Windows Ink</span>.</li>
        <li>Si ya estaba activado, desconecta la tableta y vuelve a conectarla.</li>
      </ol>
      {program !== null && <PenTest />}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={close}
          className={`${button} [--dialog-bg:var(--color-deep)] [--dialog-border:var(--color-ocean)]`}
        >
          Seguir dibujando
        </button>
        <button type="button" onClick={mute} className={button}>
          No volver a avisar
        </button>
      </div>
    </Dialog>
  );
}

/** Dice qué llega al apretar con el lápiz */
function PenTest() {
  const [seen, setSeen] = useState<{ pen: boolean; pressure: number } | null>(null);
  const read = (e: PointerEvent) => {
    if (e.buttons === 0) return;
    setSeen({ pen: e.pointerType === "pen", pressure: e.pressure });
  };
  const percent = Math.round((seen?.pressure ?? 0) * 100);
  return (
    <div
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        read(e);
      }}
      onPointerMove={read}
      className="touch-none select-none cursor-crosshair h-24 border-2 border-dashed border-ocean flex flex-col items-center justify-center gap-2 px-4 text-center"
    >
      {!seen ? (
        <p className="text-sm text-muted">Pruébalo aquí: aprieta y mueve el lápiz.</p>
      ) : seen.pen ? (
        <>
          <p role="status" className="text-ice">Lápiz detectado. Presión: {percent}%</p>
          <div className="w-full h-2 bg-deep">
            <div className="h-full bg-glow" style={{ width: `${percent}%` }} />
          </div>
        </>
      ) : (
        <p role="status" className="text-sm text-error">Sigue llegando como ratón, sin presión.</p>
      )}
    </div>
  );
}
