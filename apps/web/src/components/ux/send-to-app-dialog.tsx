// En el navegador: la app de escritorio ha abierto esta página para pedir los
// dibujos. No se manda nada hasta pulsar "Enviar".
import { useEffect, useState, useSyncExternalStore } from "react";
import { isDesktop } from "@utils/desktop";
import { readLibrary, sendLibrary, sendTarget } from "@/project/web-transfer";
import Dialog from "./dialog";

type Library = Awaited<ReturnType<typeof readLibrary>>;

const button = "dialog-box clic-btn px-4 py-2.5 cursor-pointer disabled:opacity-40";

const subscribe = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};

export default function SendToAppDialog() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const target = isDesktop ? null : sendTarget(hash);
  // key: con otro enlace se empieza de cero
  return target && <SendDialog key={target} target={target} />;
}

function SendDialog({ target }: { target: string }) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [status, setStatus] = useState<"ask" | "sending" | "sent" | "error">("ask");

  useEffect(() => {
    readLibrary().then(setLibrary, () => setStatus("error"));
  }, []);

  const close = () => {
    // Quita el enlace: ya está usado, y al recargar no vuelve a preguntar
    history.replaceState(null, "", window.location.pathname);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  const send = async () => {
    if (!library) return;
    setStatus("sending");
    try {
      await sendLibrary(target, library);
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };
  const count = library?.projects.length ?? 0;

  return (
    <Dialog
      open
      dismissible={false}
      onClose={close}
      onEscape={close}
      title="Llevar los dibujos a la app"
      className="m-auto bg-transparent text-fg backdrop:bg-abyss/70 w-[min(34rem,calc(100vw-2rem))]"
    >
      {status === "sent" ? (
        <p role="status">Enviados. Ya puedes volver a la app de escritorio.</p>
      ) : (
        <>
          <p>
            La app de escritorio de este equipo pide tus dibujos.{" "}
            {library && (count === 0
              ? "En este navegador no hay ninguno guardado."
              : <>Se enviarán <span className="text-ice">{count}</span>, con sus carpetas.</>)}
          </p>
          <p className="text-sm text-muted">
            Aquí no se borra nada, y no salen de este equipo. Va lo guardado: si
            tienes cambios sin guardar en otra pestaña, pulsa antes Ctrl+S. Si no
            has abierto tú esto desde la app, cancela.
          </p>
        </>
      )}
      {status === "error" && (
        <p role="alert" className="text-sm text-error">
          No se pudo enviar. Vuelve a pulsar «Traer de la web» en la app.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {status !== "sent" && count > 0 && (
          <button
            type="button"
            disabled={status === "sending"}
            onClick={() => void send()}
            className={`${button} [--dialog-bg:var(--color-deep)] [--dialog-border:var(--color-ocean)]`}
          >
            {status === "sending" ? "Enviando…" : "Enviar"}
          </button>
        )}
        <button type="button" onClick={close} className={button}>
          {status === "sent" ? "Cerrar" : "Cancelar"}
        </button>
      </div>
    </Dialog>
  );
}
