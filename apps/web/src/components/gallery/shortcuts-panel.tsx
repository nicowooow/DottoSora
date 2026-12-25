// Extras → Atajos: usar los de DottoSora o ponerse los propios.
import { useEffect, useState } from "react";
import { Field, Segmented } from "@components/forms/fields";
import { MODE_TOOLS } from "@/drawing/tool-items";
import type { Mode } from "@/project/types";
import {
  actionsOf, defaultKey, readKey, resetShortcuts, setCustomShortcuts, setShortcut,
  shortcutLabel, titleOf, useShortcutKeys, useShortcutSettings, type ShortcutId,
} from "@/settings/shortcuts";

export default function ShortcutsPanel({ mode }: { mode: Mode }) {
  const { custom, own } = useShortcutSettings();
  const keys = useShortcutKeys();
  /** El que se está cambiando: espera a que se pulse la tecla */
  const [waiting, setWaiting] = useState<ShortcutId | null>(null);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);

  const put = (id: ShortcutId, key: string | null) => {
    const taken = setShortcut(id, key);
    setStatus(
      taken.length > 0
        ? { text: `${shortcutLabel(key)} era de ${taken.map((t) => `«${titleOf(t)}»`).join(" y ")}: se queda sin atajo.` }
        : null,
    );
  };

  useEffect(() => {
    if (!waiting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Que no haga lo suyo: ni cerrar la galería ni guardar
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.key === "Escape") return setWaiting(null);
      const read = readKey(e);
      if (!read) return; // solo Ctrl, Shift...: falta la tecla
      if ("error" in read) return setStatus({ text: read.error, error: true });
      put(waiting, read.key);
      setWaiting(null);
    };
    // capture: antes que nadie
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [waiting]);

  const row = (id: ShortcutId) => {
    const changed = custom && own[id] !== undefined;
    return (
      <li key={id} className="flex items-center gap-3 py-1 border-b border-deep">
        <span className="min-w-0 flex-1 truncate">{titleOf(id)}</span>
        {changed && (
          <button
            type="button"
            title={`Volver a ${shortcutLabel(defaultKey(id)) || "sin atajo"}`}
            onClick={() => put(id, defaultKey(id))}
            className="text-xs text-muted hover:text-fg underline cursor-pointer"
          >
            Volver
          </button>
        )}
        {keys[id] && (
          <button
            type="button"
            title="Dejar sin atajo"
            aria-label={`Quitar el atajo de ${titleOf(id)}`}
            onClick={() => put(id, null)}
            className="px-1 text-muted hover:text-fg cursor-pointer"
          >
            ✕
          </button>
        )}
        <button
          type="button"
          aria-label={`Atajo de ${titleOf(id)}: ${shortcutLabel(keys[id]) || "ninguno"}. Cambiar`}
          onClick={() => {
            setStatus(null);
            setWaiting(waiting === id ? null : id);
          }}
          onBlur={() => setWaiting((now) => (now === id ? null : now))}
          className={`w-36 px-2 py-1 border-2 text-sm truncate cursor-pointer outline-none focus-visible:border-glow ${
            waiting === id ? "border-glow text-muted" : changed ? "border-ocean text-ice bg-night" : "border-deep text-ice bg-night"
          }`}
        >
          {waiting === id ? "Pulsa la tecla…" : shortcutLabel(keys[id]) || "—"}
        </button>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <Field label="Atajos que se usan" group>
        <Segmented
          value={custom ? "own" : "default"}
          options={[
            { value: "default", label: "Los de DottoSora" },
            { value: "own", label: "Los míos" },
          ]}
          onChange={(value) => {
            setStatus(null);
            setCustomShortcuts(value === "own");
          }}
        />
      </Field>
      <p className="text-sm text-muted">
        Pulsa un atajo y luego la tecla que quieras. Valen para los tres modos. Guardar (Ctrl+S), pegar
        (Ctrl+V), Esc, Supr, Enter y las flechas son fijos.
      </p>
      {/* Pegado arriba: la lista es larga y el aviso no se vería */}
      {status && (
        <p
          role={status.error ? "alert" : "status"}
          className={`sticky top-0 bg-bg py-1 text-sm ${status.error ? "text-error" : "text-ice"}`}
        >
          {status.text}
        </p>
      )}
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <section className="flex flex-col gap-2">
          <h2 className="font-silk text-ice">Herramientas</h2>
          <ul>{MODE_TOOLS[mode].map(row)}</ul>
        </section>
        <section className="flex flex-col gap-2">
          <h2 className="font-silk text-ice">Acciones</h2>
          <ul>{actionsOf(mode).map(row)}</ul>
        </section>
      </div>
      {Object.keys(own).length > 0 && (
        <button
          type="button"
          onClick={() => {
            setStatus(null);
            resetShortcuts();
          }}
          className="self-start text-sm text-muted hover:text-fg underline cursor-pointer"
        >
          Borrar los míos y empezar de nuevo
        </button>
      )}
    </div>
  );
}
