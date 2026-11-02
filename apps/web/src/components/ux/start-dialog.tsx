// Dialog que sale al entrar en una ruta de dibujo sin proyecto abierto:
//   Crear nuevo · Abrir guardado · Volver al inicio
import { useState } from "react";
import Dialog from "@components/ux/dialog";
import UseSvg from "@components/ui/use-svg";
import { useProject } from "@/context/project-context";
import { MODE_LABELS } from "@/project/presets";
import type { Mode, Project } from "@/project/types";
import { navigate } from "@router/router";
import { deleteProject, saveProject } from "@/storage/projects-db";
import NewProjectForm from "../forms/new-project/new-project-form";
import OpenProject from "../forms/new-project/open-project";

type View = "menu" | "new" | "open";

const bigButton =
  "dialog-box parent-clic-btn flex items-center gap-3 w-full px-4 py-3 cursor-pointer text-left";

export default function StartDialog({ mode }: { mode: Mode }) {
  const { project, setProject } = useProject();
  const [view, setView] = useState<View>("menu");

  // Se abre si no hay proyecto o si el abierto es de otro modo
  const open = !project || project.mode !== mode;

  const startProject = (p: Project) => {
    setProject(p);
    setView("menu"); // para la próxima vez que se abra
    // Un .json de otro modo te lleva a su ruta (allí ya no sale el dialog)
    if (p.mode !== mode) navigate(`/${p.mode}`);
  };
  // Borra un guardado de la lista SIN abrirlo.
  // (remove() del contexto es otra cosa: borra el proyecto que está abierto)
  // Te quedas en la lista: OpenProject quita el borrado él solo.
  const removeProject = (p: Project) => deleteProject(p.id);

  const titles: Record<View, string> = {
    menu: MODE_LABELS[mode],
    new: `Nuevo dibujo · ${MODE_LABELS[mode]}`,
    open: "Abrir guardado",
  };

  return (
    <Dialog
      open={open}
      // Sin proyecto no hay nada que mostrar detrás: no se puede cerrar
      dismissible={false}
      onClose={() => {}}
      title={titles[view]}
      className="m-auto bg-transparent text-fg backdrop:bg-abyss/70 w-[min(34rem,calc(100vw-2rem))]"
    >
      {view === "menu" && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            className={bigButton}
            onClick={() => setView("new")}
          >
            <UseSvg
              icon="file-plus"
              titleSvg="Crear nuevo"
              pathSpray="/svg/files.svg"
              className="size-6 clic-btn"
            />
            Crear nuevo
          </button>
          <button
            type="button"
            className={bigButton}
            onClick={() => setView("open")}
          >
            <UseSvg
              icon="folder-open"
              titleSvg="Abrir guardado"
              pathSpray="/svg/files.svg"
              className="size-6 clic-btn"
            />
            Abrir guardado
          </button>
          <button
            type="button"
            className={bigButton}
            onClick={() => navigate("/")}
          >
            <UseSvg
              icon="arrow-back"
              titleSvg="Volver"
              pathSpray="/svg/arrows.svg"
              className="size-6 clic-btn"
            />
            Volver al inicio
          </button>
        </div>
      )}

      {view === "new" && (
        <NewProjectForm
          mode={mode}
          onBack={() => setView("menu")}
          onCreate={(p) => {
            // Se guarda al crearlo para que salga en "Abrir guardado"
            void saveProject(p);
            startProject(p);
          }}
        />
      )}

      {view === "open" && (
        <OpenProject
          mode={mode}
          onBack={() => setView("menu")}
          onOpen={startProject}
          onDelete={removeProject}
        />
      )}
    </Dialog>
  );
}
