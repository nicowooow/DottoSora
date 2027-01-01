// Galería de un modo, a pantalla completa: carpetas a la izquierda y dibujos
// a la derecha. Sale al entrar sin ningún dibujo abierto y, con uno abierto,
// al pulsar Esc (menuOpen).
import { useState } from "react";
import Dialog from "@components/ux/dialog";
import EditableText from "@components/inputs/editable-text";
import InputFile from "@components/inputs/input-file";
import NewProjectForm from "@components/forms/new-project/new-project-form";
import { Select } from "@components/forms/fields";
import { IconButton } from "@components/ui/icon-button";
import { MenuItem, PopoverMenu } from "@components/ui/popover-menu";
import UseSvg from "@components/ui/use-svg";
import { useProject } from "@/context/project-context";
import { MODE_LABELS, isProject } from "@/project/presets";
import type { Folder, Mode, Project } from "@/project/types";
import { copyOf, newFolder } from "@/project/folders";
import { useLibrary } from "@/project/use-library";
import { saveProject } from "@/storage/projects-db";
import { readFileJSON } from "@/utils/file";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";
import { useBusy } from "@utils/use-busy";
import { navigate } from "@router/router";
import { isDesktop } from "@utils/desktop";
import FolderButton from "./folder-button";
import MaterialsPanel from "./materials-panel";
import ProjectCard, { DeletedCard, type FolderOption } from "./project-card";
import ShortcutsPanel from "./shortcuts-panel";
import WebImport from "./web-import";

/** Qué se está viendo. id null = fuera de carpetas */
type View = { kind: "folder"; id: string | null } | { kind: "recent" } | { kind: "materials" } | { kind: "shortcuts" } | { kind: "trash" };
const ROOT: View = { kind: "folder", id: null };

const SORTS = {
  updated: { label: "Más recientes", compare: (a: Project, b: Project) => b.updatedAt - a.updatedAt },
  name: {
    label: "Alfabéticamente",
    // numeric: "Dibujo 2" antes que "Dibujo 10"
    compare: (a: Project, b: Project) => a.name.localeCompare(b.name, "es", { numeric: true }),
  },
  created: { label: "Fecha de creación", compare: (a: Project, b: Project) => b.createdAt - a.createdAt },
};
type Sort = keyof typeof SORTS;
const SORT_KEY = "dottosora:gallery-sort";

const loadSort = (): Sort => {
  try {
    const saved = readLocalStorage(SORT_KEY);
    return saved in SORTS ? saved : "updated";
  } catch {
    return "updated"; // nada guardado o localStorage bloqueado
  }
};

const grid = "grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))] gap-5";

export default function ProjectGallery({
  mode,
  menuOpen,
  onMenuClose,
}: {
  mode: Mode;
  /** Abrirla encima del dibujo aunque ya haya proyecto */
  menuOpen: boolean;
  onMenuClose: () => void;
}) {
  const { project, openProject, close, remove, leave, saveName, pendingLeave } = useProject();

  // Se abre si no hay proyecto o si el abierto es de otro modo
  const hasProject = project?.mode === mode;
  const open = !hasProject || menuOpen;

  const library = useLibrary(mode, open);
  const { folders, projects } = library;
  const [chosenView, setView] = useState<View>(ROOT);
  const [busy, run] = useBusy();
  const [creating, setCreating] = useState(false);
  /** Trayendo dibujos del navegador (solo en la app de escritorio) */
  const [importing, setImporting] = useState(false);
  /** Carpeta recién creada: se abre con el nombre listo para escribir */
  const [namingId, setNamingId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>(loadSort);

  const folder = chosenView.kind === "folder" ? library.existing(chosenView.id) : null;
  // La carpeta que se veía pudo borrarse
  const view: View = chosenView.kind === "folder" && !folder ? ROOT : chosenView;

  // ---------- Qué se ve ----------
  const folderIdOf = (p: Project) => library.existing(p.folderId)?.id ?? null;
  const childrenOf = (id: string | null) =>
    folders
      .filter((f) => (library.existing(f.parentId)?.id ?? null) === id)
      .sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
  const kept = projects.filter((p) => !p.deletedAt);
  const deleted = projects
    .filter((p) => p.deletedAt)
    .sort((a, b) => b.deletedAt! - a.deletedAt!);

  const visible =
    view.kind === "materials" || view.kind === "shortcuts"
      ? []
      : view.kind === "trash"
      ? deleted
      : view.kind === "recent"
        ? kept
            .filter((p) => p.openedAt)
            .sort((a, b) => b.openedAt! - a.openedAt!)
            .slice(0, 30)
        : kept.filter((p) => folderIdOf(p) === view.id).sort(SORTS[sort].compare);
  const subfolders = view.kind === "folder" ? childrenOf(view.id) : [];

  /** El abierto, con lo que aún no se ha guardado */
  const live = (p: Project) => (p.id === project?.id ? project : p);
  /** Los dibujos de una carpeta, contando los de las carpetas de dentro */
  const inside = (id: string) => {
    const ids = library.withInner(id);
    return kept.filter((p) => p.folderId && ids.has(p.folderId));
  };
  const folderProps = (f: Folder) => {
    const content = inside(f.id);
    return {
      name: f.name,
      cover: content[0] && live(content[0]),
      detail: `${content.length} ${content.length === 1 ? "dibujo" : "dibujos"}`,
      onOpen: () => setView({ kind: "folder", id: f.id }),
      onDropProject: (id: string) => void library.changeProject(id, { folderId: f.id }),
    };
  };
  /** Todas, en orden y con su ruta: "Clases / Mates" */
  const folderOptions = (parent: string | null = null, path = ""): FolderOption[] =>
    childrenOf(parent).flatMap((f) => [
      { id: f.id, label: path + f.name },
      ...folderOptions(f.id, `${path}${f.name} / `),
    ]);
  const options = folderOptions();

  // ---------- Abrir y salir ----------
  const resume = () => {
    setCreating(false);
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

  // Esc retrocede un paso: menú → formulario → carpeta de fuera → inicio.
  // Con un dibujo abierto va directo al inicio: Esc abre la galería y otro Esc sale
  const goBack = () => {
    const menu = document.querySelector<HTMLElement>(":popover-open");
    if (menu) menu.hidePopover();
    else if (creating) setCreating(false);
    else if (hasProject) goHome();
    else if (view.kind !== "folder") setView(ROOT);
    else if (folder) setView({ kind: "folder", id: folder.parentId });
    else goHome();
  };

  // Reemplaza al que esté abierto: leave() avisa si tiene cambios sin guardar
  const openIt = (p: Project) => {
    // El que ya está abierto no se recarga: perdería lo no guardado
    if (p.id === project?.id) return resume();
    leave(() => {
      openProject(p);
      resume();
    });
  };

  const create = (draft: Project) =>
    leave(() => {
      const p = {
        ...draft,
        folderId: folder?.id ?? null,
        // La cuadrícula sale puesta, salvo que se eligiera no tenerla
        ...(draft.mode === "vectorial" && draft.grid === "none" && {
          guides: { grid: false, ruler: true },
        }),
      };
      // Se guarda al crearlo para que salga en la galería
      void saveProject(p);
      openProject(p);
      resume();
    });

  // ---------- Organizar ----------
  const rename = async (p: Project, name: string) => {
    if (p.id === project?.id) {
      await saveName(name).catch(() => library.setError("No se pudo guardar el nombre."));
    }
    await library.changeProject(p.id, { name });
  };

  const trash = async (p: Project) => {
    if (p.id !== project?.id) {
      return void library.changeProject(p.id, { deletedAt: Date.now() });
    }
    // Con lo último que se dibujó, aunque no se hubiera guardado
    try {
      await remove();
      await library.reload();
    } catch {
      library.setError("No se pudo mandar a la papelera.");
    }
  };

  const duplicate = (p: Project) => {
    void run(() => library.addProject(copyOf(live(p), { folderId: p.folderId })));
  };

  const addFolder = async (parentId: string | null) => {
    const created = newFolder(mode, "Carpeta nueva", parentId);
    if (!(await library.addFolder(created))) return;
    setView({ kind: "folder", id: created.id });
    setNamingId(created.id);
  };

  const importFile = async (files: File[]) => {
    document.querySelector<HTMLElement>(":popover-open")?.hidePopover();
    try {
      const data = await readFileJSON(files[0]);
      if (!isProject(data)) throw new Error();
      if (data.mode !== mode) {
        return library.setError(
          `Ese dibujo es de ${MODE_LABELS[data.mode]}: impórtalo desde su galería.`,
        );
      }
      await library.addProject({
        ...data,
        // Si ya está en la galería se añade aparte, sin pisar el que hay
        id: projects.some((p) => p.id === data.id) ? crypto.randomUUID() : data.id,
        folderId: folder?.id ?? null,
        openedAt: undefined,
        deletedAt: undefined,
      });
    } catch {
      library.setError("Ese archivo no es un proyecto de DottoSora válido.");
    }
  };

  const changeSort = (next: Sort) => {
    setSort(next);
    try {
      saveLocalStorage(SORT_KEY, next);
    } catch {
      // localStorage bloqueado: vale hasta recargar
    }
  };

  const isAt = (id: string | null) => view.kind === "folder" && view.id === id;
  /** La carpeta de primer nivel donde se está, para marcarla en la lista */
  const isIn = (id: string) => folder !== null && library.withInner(id).has(folder.id);
  const parent = folder && library.existing(folder.parentId);
  const title =
    view.kind === "recent"
      ? "Recientes"
      : view.kind === "materials"
        ? "Materiales"
        : view.kind === "shortcuts"
        ? "Atajos"
        : view.kind === "trash"
        ? "Papelera"
        : `Dibujos de ${MODE_LABELS[mode]}`;

  return (
    <>
      <Dialog
        open={open}
        bare
        closeOnBackdrop={false}
        // Sin proyecto no hay nada que mostrar detrás: no se puede cerrar
        dismissible={hasProject}
        onClose={resume}
        // Con otro aviso encima, Esc es suyo
        onEscape={pendingLeave || importing ? undefined : goBack}
        className="m-0 p-0 w-dvw h-dvh max-w-none max-h-none bg-bg text-fg"
      >
        {/* "open &&": cerrada no se pintan las miniaturas */}
        {open && (
          <div className="h-full flex flex-col">
            <header className="flex flex-wrap items-center gap-3 px-4 py-3 border-b-2 border-deep">
              <button
                type="button"
                onClick={goHome}
                className="flex items-center gap-2 text-sm text-muted hover:text-fg cursor-pointer outline-none focus-visible:text-glow focus-visible:underline"
              >
                <UseSvg
                  icon="arrow-back"
                  titleSvg="Volver"
                  pathSpray="/svg/arrows.svg"
                  className="size-4"
                />
                Volver al inicio
              </button>
              <span className="font-silk text-ice">{MODE_LABELS[mode]}</span>
              {hasProject && (
                <button
                  type="button"
                  onClick={resume}
                  className="dialog-box [--px-corner:3px] [--px-border:2px] ml-auto px-3.5 py-2 text-sm cursor-pointer max-w-full truncate"
                >
                  Seguir con {project.name}
                </button>
              )}
            </header>

            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
              {/* En pantallas estrechas es una fila que se desliza */}
              <nav
                aria-label="Carpetas"
                className="flex md:flex-col gap-1.5 p-3 md:w-64 shrink-0 overflow-auto border-deep max-md:border-b-2 md:border-r-2"
              >
                <FolderButton
                  row
                  name="Mis dibujos"
                  icon="house"
                  pathSpray="/svg/actions.svg"
                  active={isAt(null)}
                  onOpen={() => setView(ROOT)}
                  onDropProject={(id) => void library.changeProject(id, { folderId: null })}
                />
                {childrenOf(null).map((f) => (
                  <FolderButton key={f.id} row {...folderProps(f)} detail={undefined} active={isIn(f.id)} />
                ))}
                <FolderButton
                  row
                  name="Carpeta nueva"
                  icon="plus"
                  pathSpray="/svg/tools.svg"
                  busy={busy}
                  onOpen={() => void run(() => addFolder(null))}
                />
                <span className="hidden md:block font-silk text-xs text-muted px-1 pt-4 pb-1">
                  Extras
                </span>
                <FolderButton
                  row
                  name="Recientes"
                  icon="history"
                  active={view.kind === "recent"}
                  onOpen={() => setView({ kind: "recent" })}
                />
                <FolderButton
                  row
                  name="Materiales"
                  icon="brush"
                  pathSpray="/svg/tools.svg"
                  active={view.kind === "materials"}
                  onOpen={() => setView({ kind: "materials" })}
                />
                <FolderButton
                  row
                  name="Atajos"
                  icon="sliders-horizontal"
                  pathSpray="/svg/actions.svg"
                  active={view.kind === "shortcuts"}
                  onOpen={() => setView({ kind: "shortcuts" })}
                />
                <FolderButton
                  row
                  name="Papelera"
                  icon="trash-2"
                  pathSpray="/svg/layers-and-objects.svg"
                  active={view.kind === "trash"}
                  onOpen={() => setView({ kind: "trash" })}
                />
                {isDesktop && (
                  <FolderButton
                    row
                    name="Traer de la web"
                    icon="download"
                    onOpen={() => setImporting(true)}
                  />
                )}
              </nav>

              <main className="relative flex-1 min-h-0 min-w-0">
                {/* pb: que la última fila no quede bajo "Nuevo dibujo" */}
                <div className="h-full overflow-y-auto p-5 pb-28 flex flex-col gap-5">
                  <div className="flex flex-col gap-2">
                    {folder && (
                      <button
                        type="button"
                        onClick={() => setView({ kind: "folder", id: parent?.id ?? null })}
                        className="self-start px-2 py-1 text-sm bg-night text-muted hover:text-fg cursor-pointer"
                      >
                        ‹ {parent?.name ?? "Mis dibujos"}
                      </button>
                    )}
                    {folder ? (
                      // key: al cambiar de carpeta se empieza de cero
                      <div key={folder.id} className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <EditableText
                            label="Nombre de la carpeta"
                            value={folder.name}
                            autoFocus={namingId === folder.id}
                            className="min-w-0 max-w-full [field-sizing:content] text-2xl font-bold text-ice"
                            onCommit={(name) => void library.changeFolder({ ...folder, name })}
                            onDone={() => setNamingId(null)}
                          />
                          <PopoverMenu
                            label="Opciones de la carpeta"
                            button="⋯"
                            className="px-2 text-xl leading-none text-muted hover:text-fg"
                          >
                            <MenuItem
                              confirm="¿Seguro? Sus dibujos van a la papelera"
                              onClick={() => {
                                setView({ kind: "folder", id: folder.parentId });
                                void library.removeFolder(folder.id);
                              }}
                            >
                              Eliminar carpeta
                            </MenuItem>
                          </PopoverMenu>
                        </div>
                        <EditableText
                          multiline
                          label="Notas de la carpeta"
                          value={folder.notes}
                          placeholder="Añade notas o una descripción aquí."
                          className="w-full max-w-2xl [field-sizing:content] resize-none text-sm"
                          onCommit={(notes) => void library.changeFolder({ ...folder, notes })}
                        />
                        <span className="text-xs text-muted">
                          Creada el{" "}
                          {new Date(folder.createdAt).toLocaleDateString("es", { dateStyle: "medium" })}
                        </span>
                      </div>
                    ) : (
                      <h1 className="text-2xl font-bold text-ice">{title}</h1>
                    )}
                  </div>

                  {library.error && (
                    <p role="alert" className="text-sm text-error">{library.error}</p>
                  )}

                  {view.kind === "folder" && visible.length > 1 && (
                    <label className="flex items-center gap-2 text-sm text-muted">
                      Ordenar
                      <Select
                        value={sort}
                        options={(Object.keys(SORTS) as Sort[]).map((value) => ({
                          value,
                          label: SORTS[value].label,
                        }))}
                        onChange={changeSort}
                      />
                    </label>
                  )}
                  {view.kind === "trash" && deleted.length > 0 && (
                    <PopoverMenu
                      label="Vaciar papelera"
                      button="Vaciar papelera"
                      className="self-start text-sm text-muted hover:text-fg underline"
                    >
                      <MenuItem
                        confirm="¿Seguro? No se puede deshacer"
                        onClick={() => void library.deleteForever(deleted.map((p) => p.id))}
                      >
                        {`Eliminar ${deleted.length} para siempre`}
                      </MenuItem>
                    </PopoverMenu>
                  )}

                  {subfolders.length > 0 && (
                    <ul className={grid}>
                      {subfolders.map((f) => (
                        <li key={f.id} className="min-w-0">
                          <FolderButton {...folderProps(f)} />
                        </li>
                      ))}
                    </ul>
                  )}

                  {view.kind === "materials" ? (
                    <MaterialsPanel mode={mode} />
                  ) : view.kind === "shortcuts" ? (
                    <ShortcutsPanel mode={mode} />
                  ) : visible.length > 0 ? (
                    <ul className={grid}>
                      {visible.map((p) =>
                        view.kind === "trash" ? (
                          <DeletedCard
                            key={p.id}
                            project={p}
                            onRestore={() => void library.changeProject(p.id, { deletedAt: undefined })}
                            onDelete={() => void library.deleteForever([p.id])}
                          />
                        ) : (
                          <ProjectCard
                            key={p.id}
                            project={live(p)}
                            folderId={folderIdOf(p)}
                            folders={options}
                            time={view.kind === "recent" ? p.openedAt! : p.updatedAt}
                            onOpen={() => openIt(p)}
                            onRename={(name) => void rename(p, name)}
                            onMove={(folderId) => void library.changeProject(p.id, { folderId })}
                            onDuplicate={() => duplicate(p)}
                            onTrash={() => void trash(p)}
                          />
                        ),
                      )}
                    </ul>
                  ) : (
                    subfolders.length === 0 && (
                      <p className="text-muted">
                        {library.loading
                          ? "Cargando…"
                          : library.error
                            ? ""
                            : view.kind === "trash"
                              ? "La papelera está vacía."
                              : view.kind === "recent"
                                ? "Aquí saldrán los últimos dibujos que abras."
                                : folder
                                  ? "Carpeta vacía. Crea un dibujo o arrastra uno hasta ella."
                                  : "Aún no hay dibujos. Empieza con «Nuevo dibujo»."}
                      </p>
                    )
                  )}
                </div>

                {view.kind !== "trash" && view.kind !== "materials" && view.kind !== "shortcuts" && (
                  <div className="dialog-box [--dialog-bg:var(--color-deep)] [--dialog-border:var(--color-ocean)] absolute! bottom-5 left-1/2 -translate-x-1/2 flex items-stretch">
                    <button
                      type="button"
                      onClick={() => setCreating(true)}
                      className="flex items-center gap-2 pl-5 pr-4 py-3 whitespace-nowrap cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-glow"
                    >
                      <UseSvg icon="plus" titleSvg="" pathSpray="/svg/tools.svg" className="size-5" />
                      Nuevo dibujo
                    </button>
                    <PopoverMenu label="Más formas de añadir" button="▾" className="px-4 border-l-2 border-ocean">
                      <IconButton
                        icon="folder-open"
                        busy={busy}
                        onClick={() => {
                          document.querySelector<HTMLElement>(":popover-open")?.hidePopover();
                          void run(() => addFolder(folder?.id ?? null));
                        }}
                      >
                        Carpeta nueva aquí
                      </IconButton>
                      <InputFile
                        label="Importar dibujo (.json)"
                        accept=".json,application/json"
                        icon="download"
                        busy={busy}
                        onFiles={(files) => void run(() => importFile(files))}
                        className="[--px-corner:3px] [--px-border:2px] px-3.5 py-2 gap-2"
                      />
                    </PopoverMenu>
                  </div>
                )}
              </main>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={open && creating}
        // Un clic fuera perdería lo escrito. Esc lo lleva la galería (goBack)
        dismissible={false}
        onClose={() => setCreating(false)}
        title={`Nuevo dibujo · ${folder?.name ?? MODE_LABELS[mode]}`}
        className="m-auto bg-transparent text-fg backdrop:bg-abyss/70 w-[min(34rem,calc(100vw-2rem))]"
      >
        {creating && (
          <NewProjectForm mode={mode} onBack={() => setCreating(false)} onCreate={create} />
        )}
      </Dialog>

      <Dialog
        open={open && importing}
        dismissible={false} // con sus propios botones
        onClose={() => setImporting(false)}
        onEscape={() => setImporting(false)}
        title="Traer los dibujos de la web"
        className="m-auto bg-transparent text-fg backdrop:bg-abyss/70 w-[min(34rem,calc(100vw-2rem))]"
      >
        {importing && (
          <WebImport
            openId={project?.id}
            onImported={() => void library.reload()}
            onClose={() => setImporting(false)}
          />
        )}
      </Dialog>
    </>
  );
}
