// Aviso al salir de un dibujo con cambios sin guardar.
// Lo abre leave() de project-context: vale para cualquier salida.
import { useState } from "react";
import { useProject } from "@/context/project-context";
import { useBusy } from "@utils/use-busy";
import Dialog from "./dialog";

const button = "dialog-box clic-btn px-4 py-2.5 cursor-pointer disabled:opacity-40";

export default function UnsavedDialog() {
  const { project, pendingLeave, cancelLeave, save } = useProject();
  const [busy, run] = useBusy();
  const [error, setError] = useState(false);

  const cancel = () => {
    setError(false);
    cancelLeave();
  };
  const leaveNow = () => {
    cancel();
    pendingLeave?.();
  };
  const saveAndLeave = async () => {
    try {
      await save();
      leaveNow();
    } catch {
      setError(true); // no se sale: se perdería el dibujo
    }
  };

  return (
    <Dialog
      open={pendingLeave !== null}
      dismissible={false} // sin botón "cerrar": ya está "Cancelar"
      onClose={cancel}
      onEscape={busy ? undefined : cancel}
      title="Cambios sin guardar"
      className="m-auto bg-transparent text-fg backdrop:bg-abyss/70 w-[min(34rem,calc(100vw-2rem))]"
    >
      <p>
        Si sales ahora perderás los últimos cambios de{" "}
        <span className="text-ice">{project?.name}</span>.
      </p>
      {error && (
        <p role="alert" className="text-sm text-error">
          No se pudo guardar el dibujo.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          aria-busy={busy}
          onClick={() => void run(saveAndLeave)}
          className={`${button} [--dialog-bg:var(--color-deep)] [--dialog-border:var(--color-ocean)]`}
        >
          {busy ? "Guardando…" : "Guardar y salir"}
        </button>
        <button type="button" disabled={busy} onClick={leaveNow} className={`${button} text-error`}>
          Salir sin guardar
        </button>
        <button type="button" disabled={busy} onClick={cancel} className={button}>
          Cancelar
        </button>
      </div>
    </Dialog>
  );
}
