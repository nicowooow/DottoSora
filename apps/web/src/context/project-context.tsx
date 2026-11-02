import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { isProject } from "@/project/presets";
import type { Project } from "@/project/types";
import { deleteProject, saveProject } from "@/storage/projects-db";

type IProjectContext = {
  /** Proyecto abierto, o null si todavía no se ha creado/abierto ninguno */
  project: Project | null;
  setProject: (project: Project | null) => void;
  /** Guarda el proyecto actual en el navegador (también con Ctrl/Cmd + S) */
  save: () => Promise<void>;
  /** Borra el proyecto actual del navegador y lo cierra */
  remove: () => Promise<void>;
  /** Cierra el proyecto (sin borrarlo): al volver a una ruta de dibujo sale el menú */
  close: () => void;
};

const ProjectContext = createContext<IProjectContext | undefined>(undefined);

// Proyecto abierto ahora mismo: se recuerda para que al refrescar siga abierto
const OPEN_KEY = "dottosora:open-project";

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

  // Cada vez que cambia el proyecto (abrir, renombrar, guardar, cerrar)
  // se apunta en localStorage. null = cerrado → se borra la clave.
  useEffect(() => {
    try {
      if (project) localStorage.setItem(OPEN_KEY, JSON.stringify(project));
      else localStorage.removeItem(OPEN_KEY);
    } catch {
      // localStorage bloqueado (modo privado...): simplemente no se recuerda
    }
  }, [project]);

  const close = () => setProject(null);

  const save = async () => {
    if (!project) return;
    const updated = { ...project, updatedAt: Date.now() };
    await saveProject(updated);
    setProject(updated);
  };

  // "delete" es palabra reservada de JS: no vale como nombre de variable
  const remove = async () => {
    if (!project) return;
    await deleteProject(project.id); // lo quita de IndexedDB
    setProject(null); // sin proyecto → vuelve a salir el StartDialog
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
    <ProjectContext.Provider value={{ project, setProject, save, remove, close }}>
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
