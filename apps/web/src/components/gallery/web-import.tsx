// En la app de escritorio: espera los dibujos que manda el navegador.
import { useEffect, useState } from "react";
import { importLibrary, type ImportResult } from "@/project/web-transfer";
import { callDesktop } from "@utils/desktop";

const button = "dialog-box clic-btn px-4 py-2.5 cursor-pointer";

/** "3 nuevos, 1 actualizado" */
function describe({ added, updated, copied, same }: ImportResult) {
  const parts = [
    added && `${added} ${added === 1 ? "nuevo" : "nuevos"}`,
    updated && `${updated} ${updated === 1 ? "actualizado" : "actualizados"}`,
    copied && `${copied} con cambios en los dos sitios (guardados aparte, «de la web»)`,
    same && `${same} ${same === 1 ? "ya estaba" : "ya estaban"}`,
  ].filter(Boolean);
  return parts.length > 0 ? `Listo: ${parts.join(", ")}.` : "En ese navegador no había dibujos.";
}

export default function WebImport({
  openId,
  onImported,
  onClose,
}: {
  /** El dibujo abierto: no se cambia por debajo */
  openId?: string;
  onImported: () => void;
  onClose: () => void;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stopped = false;
    const token = crypto.randomUUID();
    const run = async () => {
      try {
        const url = await callDesktop<string>("web_import_start", { token });
        if (stopped) return;
        setLink(url);
        await callDesktop("web_import_open");
        const data = await callDesktop<ArrayBuffer>("web_import_wait", { token });
        if (stopped) return;
        const imported = await importLibrary(JSON.parse(new TextDecoder().decode(data)), openId);
        setResult(imported);
        onImported();
      } catch {
        if (!stopped) setError(true);
      }
    };
    // Con retraso: React monta dos veces al desarrollar, y se abrirían dos pestañas
    const timer = setTimeout(() => void run(), 50);
    return () => {
      stopped = true;
      clearTimeout(timer);
      callDesktop("web_import_cancel", { token }).catch(() => {});
    };
    // Solo al abrir y al reintentar: openId y onImported no cambian mientras tanto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  if (result || error) {
    return (
      <>
        <p role={error ? "alert" : "status"} className={error ? "text-error" : ""}>
          {result ? describe(result) : "No llegaron los dibujos. Vuelve a intentarlo."}
        </p>
        <div className="flex flex-wrap gap-3">
          {error && (
            <button
              type="button"
              className={button}
              onClick={() => {
                setError(false);
                setLink(null);
                setAttempt((n) => n + 1);
              }}
            >
              Reintentar
            </button>
          )}
          <button type="button" className={button} onClick={onClose}>Cerrar</button>
        </div>
      </>
    );
  }
  return (
    <>
      <p>Se ha abierto DottoSora en tu navegador. Pulsa allí «Enviar» y vuelve aquí.</p>
      <p className="text-sm text-muted">
        Vienen los dibujos, pero no tus pinceles y fuentes: súbelos también aquí, en Materiales.
      </p>
      {link && (
        <label className="flex flex-col gap-1 text-sm text-muted">
          ¿Dibujas en otro navegador? Copia este enlace y ábrelo en él:
          <input
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
            className="w-full px-2.5 py-1.5 bg-night border-2 border-deep text-ice text-xs outline-none focus:border-glow"
          />
        </label>
      )}
      <div>
        <button type="button" className={button} onClick={onClose}>Cancelar</button>
      </div>
    </>
  );
}
