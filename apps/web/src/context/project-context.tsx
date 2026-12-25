import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { isProject } from "@/project/presets";
import type { Project } from "@/project/types";
import { deleteProject, saveProject } from "@/storage/projects-db";
import { readLocalStorage } from "@utils/local-storage";

type IProjectContext = {
  /** Proyecto abierto, o null si todavía no se ha creado/abierto ninguno */
  project: Project | null;
  /** Cambia el proyecto abierto (dibujar, renombrar). Para abrir otro: openProject */
  setProject: Dispatch<SetStateAction<Project | null>>;
  /** Abre un proyecto. No avisa: envuélvelo en leave() */
  openProject: (project: Project) => void;
  /** Cambia cada vez que se abre o se cierra un proyecto */
  session: number;
  /** Guarda el proyecto actual en el navegador (también con Ctrl/Cmd + S) */
  save: () => Promise<void>;
  /** Borra el proyecto actual del navegador y lo cierra */
  remove: () => Promise<void>;
  /** Cierra el proyecto (sin borrarlo): al volver a una ruta de dibujo sale el menú */
  close: () => void;
  /**
   * Para cualquier acción que cierre el dibujo: si hay cambios sin guardar
   * pregunta antes (UnsavedDialog); si no, la hace directamente.
   */
  leave: (action: () => void) => void;
  /** Acción que espera respuesta en el UnsavedDialog */
  pendingLeave: (() => void) | null;
  cancelLeave: () => void;
};

const ProjectContext = createContext<IProjectContext | undefined>(undefined);

// Proyecto abierto ahora mismo: se recuerda para que al refrescar siga abierto
const OPEN_KEY = "dottosora:open-project";
// Existe solo si ese proyecto tiene cambios sin guardar
const UNSAVED_KEY = "dottosora:unsaved";

/** Lee el proyecto que estaba abierto antes de refrescar (o null) */
const loadOpenProject = (): Project | null => {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "null");
    return isProject(data) ? data : null;
  } catch {
    return null; // JSON roto o localStorage bloqueado
  }
};

export const ProjectProvider = ({ children }: { children: ReactNode }) => {
  // Función en useState = solo se lee localStorage en el 1er render
  const [project, setProject] = useState<Project | null>(loadOpenProject);
  // La versión que está guardada. Cada cambio crea otro objeto, así que
  // si no es el mismo que "project" hay cambios sin guardar
  const [saved, setSaved] = useState<Project | null>(() =>
    project && !readLocalStorage(UNSAVED_KEY) ? project : null,
  );
  const [session, setSession] = useState(0);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const unsaved = project !== null && project !== saved;
  // false = no cupo en localStorage: al cerrar la pestaña se perdería
  const rememberedRef = useRef(true);

  // Cada vez que cambia el proyecto (abrir, renombrar, guardar, cerrar)
  // se apunta en localStorage. null = cerrado → se borra la clave.
  useEffect(() => {
    try {
      if (project) localStorage.setItem(OPEN_KEY, JSON.stringify(project));
      else localStorage.removeItem(OPEN_KEY);
      if (unsaved) localStorage.setItem(UNSAVED_KEY, "1");
      else localStorage.removeItem(UNSAVED_KEY);
      rememberedRef.current = true;
    } catch {
      rememberedRef.current = false;
      try {
        // Dibujo demasiado grande (~5 MB): mejor nada que una versión vieja
        localStorage.removeItem(OPEN_KEY);
        localStorage.removeItem(UNSAVED_KEY);
      } catch {
        // localStorage bloqueado (modo privado...)
      }
    }
  }, [project, unsaved]);

  // Aviso del navegador al cerrar la pestaña, solo si se perdería algo
  useEffect(() => {
    if (!unsaved) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!rememberedRef.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [unsaved]);

  const change = (next: Project | null) => {
    setProject(next);
    setSaved(next);
    setSession((n) => n + 1);
  };
  const openProject = (next: Project) => change(next);
  const close = () => change(null);

  const leave = (action: () => void) => {
    // () => action: setState llamaría a la función en vez de guardarla
    if (unsaved) setPendingLeave(() => action);
    else action();
  };
  const cancelLeave = () => setPendingLeave(null);

  const save = async () => {
    if (!project) return;
    const updated = { ...project, updatedAt: Date.now() };
    await saveProject(updated);
    // Si se dibujó algo mientras guardaba, eso sigue sin guardar: no se pisa
    setProject((current) => (current === project ? updated : current));
    setSaved(updated);
  };

  // "delete" es palabra reservada de JS: no vale como nombre de variable
  const remove = async () => {
    if (!project) return;
    await deleteProject(project.id); // lo quita de IndexedDB
    close(); // sin proyecto → vuelve a salir el StartDialog
  };

  // Atajo Ctrl + S (Cmd + S en Mac). preventDefault evita el
  // "Guardar página como..." del navegador.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <ProjectContext.Provider value={{
        project,
        setProject,
        openProject,
        session,
        save,
        remove,
        close,
        leave,
        pendingLeave,
        cancelLeave,
      }}>
      {children}
    </ProjectContext.Provider>
  );
};

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error(
      "useProject debe ser utilizado dentro de un ProjectProvider",
    );
  }
  return context;
};
