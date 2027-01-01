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
import type { Rect } from "@dottosora/core";
import { isProject } from "@/project/presets";
import type { GuidesShown, Project } from "@/project/types";
import { saveProject, updateProject } from "@/storage/projects-db";
import { readLocalStorage } from "@utils/local-storage";

type IProjectContext = {
  /** Proyecto abierto, o null si todavía no se ha creado/abierto ninguno */
  project: Project | null;
  /** Cambia el proyecto abierto (dibujar, renombrar). Para abrir otro: openProject */
  setProject: Dispatch<SetStateAction<Project | null>>;
  /** Abre un proyecto. No avisa: envuélvelo en leave() */
  openProject: (project: Project) => void;
  /** Tiene cambios sin guardar */
  unsaved: boolean;
  /** Cambia cada vez que se abre o se cierra un proyecto */
  session: number;
  /** Guarda el proyecto actual en el navegador (también con Ctrl/Cmd + S) */
  save: () => Promise<void>;
  /**
   * Guarda solo el nombre: lo dibujado sin guardar sigue sin guardar.
   * Con name, además lo cambia.
   */
  saveName: (name?: string) => Promise<void>;
  /** Pone o quita cuadrícula y regla. Se guarda solo: no cuenta como cambio del dibujo */
  setGuides: (guides: GuidesShown) => void;
  /** Dónde se ha dejado la vista. Como setGuides: se guarda solo */
  setView: (view: Rect | undefined) => void;
  /** Manda el proyecto actual a la papelera, tal como está, y lo cierra */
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
  const openProject = (next: Project) => {
    change(next);
    // Para "Abierto recientemente". Si falla no pasa nada: solo es el orden
    updateProject(next.id, { openedAt: Date.now() }).catch(() => {});
  };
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

  const saveName = async (name = project?.name ?? "") => {
    if (!project || !name.trim()) return;
    const next = name === project.name ? project : { ...project, name };
    if (name === saved?.name && next === project) return;
    await updateProject(project.id, { name });
    // Si se dibujó algo mientras tanto, no se pisa: solo cambia el nombre
    if (next !== project) {
      setProject((current) =>
        current === project ? next : current?.id === next.id ? { ...current, name } : current,
      );
    }
    // Si no había más cambios que el nombre, ya está todo guardado
    const onlyName =
      saved !== null &&
      (Object.keys(project) as (keyof Project)[]).every(
        (key) => key === "name" || project[key] === saved[key],
      );
    // Si mientras tanto se guardó o se abrió otro, no se pisa
    setSaved((current) => {
      if (current === null || current !== saved) return current;
      return onlyName ? next : { ...current, name };
    });
  };

  /** Lo que se guarda solo, sin contar como cambio del dibujo */
  const setAside = (change: Pick<Project, "guides"> | Pick<Project, "view">) => {
    if (!project) return;
    const next = { ...project, ...change };
    // El mismo objeto en los dos si no había cambios. Si ya se abrió otro, no se toca
    const apply = (current: Project | null) =>
      current === project ? next : current?.id === project.id ? { ...current, ...change } : current;
    setProject(apply);
    setSaved(apply);
    updateProject(project.id, change).catch(() => {});
  };
  const setGuides = (guides: GuidesShown) => setAside({ guides });
  const setView = (view: Rect | undefined) => setAside({ view });

  // "delete" es palabra reservada de JS: no vale como nombre de variable
  const remove = async () => {
    if (!project) return;
    await saveProject(project); // con lo último, por si se restaura
    await updateProject(project.id, { deletedAt: Date.now() });
    close(); // sin proyecto → vuelve a salir la galería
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
        unsaved,
        setProject,
        openProject,
        session,
        save,
        saveName,
        setGuides,
        setView,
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
