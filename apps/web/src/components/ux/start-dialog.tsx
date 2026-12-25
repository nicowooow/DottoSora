// Dialog que sale al entrar en una ruta de dibujo sin proyecto abierto:
//   Crear nuevo · Continuar (recientes) · Abrir guardado · Volver al inicio
// Con un proyecto abierto también sale al pulsar Esc (menuOpen).
import { useState } from "react";
import Dialog from "@components/ux/dialog";
import RecentProjects from "@components/ux/recent-projects";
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
  "dialog-box parent-clic-btn flex items-center gap-3 w-full px-4 py-3 cursor-pointer text-left outline-none focus-visible:outline-2 focus-visible:outline-glow";

export default function StartDialog({
  mode,
  menuOpen,
  onMenuClose,
}: {
  mode: Mode;
  /** Abrirlo encima del dibujo aunque ya haya proyecto */
  menuOpen: boolean;
  onMenuClose: () => void;
}) {
  const { project, openProject, close, remove, leave, pendingLeave } =
    useProject();
  const [view, setView] = useState<View>("menu");

  // Se abre si no hay proyecto o si el abierto es de otro modo
  const hasProject = project?.mode === mode;
  const open = !hasProject || menuOpen;

  // Vuelve al dibujo que ya estaba abierto
  const resume = () => {
    setView("menu");
    onMenuClose();
  };

  // Igual que "Inicio" en el Header: salir cierra el proyecto
  const goHome = () => {
    if (!hasProject) return navigate("/");
    leave(() => {
      close();
      navigate("/");
    });
  };

  // Esc retrocede un paso: formulario/lista → menú → dibujo (o inicio si no hay)
  const goBack = () => {
    if (view !== "menu") setView("menu");
    else if (hasProject) resume();
    else goHome();
  };

  // Reemplaza al que esté abierto: leave() avisa si tiene cambios sin guardar
  const startProject = (p: Project, isNew = false) =>
    leave(() => {
      // Se guarda al crearlo para que salga en "Abrir guardado"
      if (isNew) void saveProject(p);
      openProject(p);
      resume(); // cierra y deja el menú listo para la próxima vez
      // Un .json de otro modo te lleva a su ruta (allí ya no sale el dialog)
      if (p.mode !== mode) navigate(`/${p.mode}`);
    });
  // Borra un guardado de la lista SIN abrirlo.
  // Si es el que está abierto, remove() del contexto además lo cierra.
  // Te quedas en la lista: OpenProject quita el borrado él solo.
  const removeProject = (p: Project) =>
    p.id === project?.id ? remove() : deleteProject(p.id);

  const titles: Record<View, string> = {
    menu: MODE_LABELS[mode],
    new: `Nuevo dibujo · ${MODE_LABELS[mode]}`,
    open: "Abrir guardado",
  };

  return (
    <Dialog
      open={open}
      // Sin proyecto no hay nada que mostrar detrás: no se puede cerrar.
      // En el formulario tampoco: un clic fuera perdería lo escrito.
      dismissible={hasProject && view === "menu"}
      onClose={resume}
      // Con el aviso de "sin guardar" encima, Esc es suyo
      onEscape={pendingLeave ? undefined : goBack}
      title={titles[view]}
      className="m-auto bg-transparent text-fg backdrop:bg-abyss/70 w-[min(34rem,calc(100vw-2rem))]"
    >
      {/* "open &&": al cerrarse se desmonta, y al reabrirse relee los recientes */}
      {open && view === "menu" && (
        <div className="flex flex-col gap-5">
          <button
            type="button"
            className={`${bigButton} [--dialog-bg:var(--color-deep)] [--dialog-border:var(--color-ocean)]`}
            onClick={() => setView("new")}
          >
            <UseSvg
              icon="file-plus"
              titleSvg="Crear nuevo"
              pathSpray="/svg/files.svg"
              className="size-6 clic-btn"
            />
            <span>
              <span className="block">Crear nuevo</span>
              <span className="block text-xs text-ice">
                Elige el lienzo y empieza a dibujar
              </span>
            </span>
          </button>

          <RecentProjects
            mode={mode}
            // El que ya está abierto no se recarga: perdería lo no guardado
            onOpen={(p) => (p.id === project?.id ? resume() : startProject(p))}
          />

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
            <span>
              <span className="block">Abrir guardado</span>
              <span className="block text-xs text-muted">
                Todos tus dibujos o un archivo .json
              </span>
            </span>
          </button>

          <button
            type="button"
            className="parent-clic-btn flex items-center gap-2 self-start py-1 text-sm text-muted hover:text-fg cursor-pointer outline-none focus-visible:text-glow focus-visible:underline"
            onClick={goHome}
          >
            <UseSvg
              icon="arrow-back"
              titleSvg="Volver"
              pathSpray="/svg/arrows.svg"
              className="size-4 clic-btn"
            />
            Volver al inicio
          </button>
        </div>
      )}

      {view === "new" && (
        <NewProjectForm
          mode={mode}
          onBack={() => setView("menu")}
          onCreate={(p) => startProject(p, true)}
        />
      )}

      {view === "open" && (
        <OpenProject
          mode={mode}
          onBack={() => setView("menu")}
          onOpen={(p) => startProject(p)}
          onDelete={removeProject}
        />
      )}
    </Dialog>
  );
}
