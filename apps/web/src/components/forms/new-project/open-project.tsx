// "Abrir guardado": desde el navegador (IndexedDB) o desde el equipo (.json)
import { useEffect, useState } from "react";
import InputFile from "@components/inputs/input-file";
import { MODE_LABELS, isProject } from "@/project/presets";
import type { Mode, Project } from "@/project/types";
import { listProjects } from "@/storage/projects-db";
import { readFileJSON } from "@/utils/file";
import { Segmented } from "../fields";
import UseSvg from "@components/ui/use-svg";
import ProjectSummary from "@components/ui/project-summary";

export default function OpenProject({
  mode,
  onBack,
  onOpen,
  onDelete,
}: {
  mode: Mode;
  onBack: () => void;
  onOpen: (project: Project) => void;
  /** Borra un guardado del navegador (devuelve promesa para esperar a que acabe) */
  onDelete: (project: Project) => Promise<void>;
}) {
  const [source, setSource] = useState<"browser" | "device">("browser");
  const [projects, setProjects] = useState<Project[] | null>(null); // null = cargando
  const [error, setError] = useState<string | null>(null);
  // id del que está "armado" para borrar: el 1er clic arma, el 2º borra
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const remove = async (p: Project) => {
    if (confirmId !== p.id) return setConfirmId(p.id);
    try {
      await onDelete(p);
      // Lo quitamos de la lista sin volver a leer IndexedDB
      setProjects((list) => list?.filter((item) => item.id !== p.id) ?? null);
      setConfirmId(null);
    } catch {
      setError("No se pudo eliminar el dibujo.");
    }
  };

  // Lee los guardados del navegador al abrir esta pantalla
  useEffect(() => {
    listProjects(mode)
      .then(setProjects)
      .catch(() => setError("No se pudieron leer los dibujos del navegador."));
  }, [mode]);

  const openFile = async (files: File[]) => {
    setError(null);
    try {
      const data = await readFileJSON(files[0]);
      if (!isProject(data)) throw new Error();
      onOpen(data); // si es de otro modo, StartDialog navega a su ruta
    } catch {
      setError("Ese archivo no es un proyecto de DottoSora válido.");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={source}
        options={[
          { value: "browser", label: "Navegador" },
          { value: "device", label: "Equipo" },
        ]}
        onChange={setSource}
      />

      {source === "browser" && (
        <ul className="flex flex-col gap-2 max-h-[50dvh] overflow-y-auto -m-1 p-1 pr-4">
          {projects === null && !error && (
            <li className="text-muted">Cargando…</li>
          )}
          {projects?.length === 0 && (
            <li className="text-muted text-sm">
              No hay dibujos de {MODE_LABELS[mode]} guardados en este navegador.
            </li>
          )}
          {projects?.map((p) => (
            // La caja (dialog-box) va en el <li> y los 2 botones van DENTRO,
            // uno al lado del otro: un <button> dentro de otro no es válido
            // y al pulsar la papelera también se abría el dibujo.
            <li
              key={p.id}
              className="dialog-box flex flex-row items-center has-[.open:hover]:[--dialog-bg:var(--color-navy)]"
            >
              <button
                type="button"
                onClick={() => onOpen(p)}
                className="open flex-1 min-w-0 px-4 py-2 text-left cursor-pointer"
              >
                <ProjectSummary project={p} />
              </button>
              {confirmId === p.id && (
                <span className="text-xs text-accent">¿Seguro?</span>
              )}
              <button
                type="button"
                onClick={() => remove(p)}
                // Si cambias de idea, al salir de la papelera se desarma
                onBlur={() => setConfirmId(null)}
                // Esc cancela el borrado, sin salir también de la lista
                onKeyDown={(e) => {
                  if (e.key !== "Escape" || confirmId !== p.id) return;
                  e.preventDefault();
                  setConfirmId(null);
                }}
                title={confirmId === p.id ? "Pulsa otra vez para eliminar" : "Eliminar"}
                aria-label={`Eliminar ${p.name}`}
                className="parent-clic-btn px-3 py-2 cursor-pointer"
              >
                <UseSvg
                  icon="trash-2"
                  titleSvg="Eliminar"
                  pathSpray="/svg/layers-and-objects.svg"
                  className={`size-5 clic-btn ${confirmId === p.id ? "text-error" : ""}`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {source === "device" && (
        <InputFile
          label="Elegir proyecto (.json)"
          accept=".json,application/json"
          icon="folder-open"
          onFiles={openFile}
        />
      )}

      {error && <p className="text-sm text-error">{error}</p>}

      <button
        type="button"
        onClick={onBack}
        className="dialog-box px-5 py-2.5 self-start clic-btn cursor-pointer"
      >
        Volver
      </button>
    </div>
  );
}
