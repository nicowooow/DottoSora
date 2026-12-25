// Contenido del dialog de Ajustes: Proyecto · Apariencia · Preferencias
import { useEscape } from "@utils/use-escape";
import { useState } from "react";
import ColorPill from "../ui/color-pill";
import InputFile from "../inputs/input-file";
import { inputClass } from "../forms/fields";
import { useColor } from "@/context/color-context";
import { useProject } from "@/context/project-context";
import { MODE_LABELS, UNIT_LABELS } from "@/project/presets";
import { exportImage, fileName } from "@/project/export-image";
import type { Project } from "@/project/types";
import {
  DEFAULT_SETTINGS,
  isSettings,
  saveSettings,
  type UserSettings,
} from "@/settings/user-settings";
import { downloadFile, readFileJSON } from "@/utils/file";
import { IconButton } from "../ui/icon-button";
import { SectionPanel } from "../ui/section-panel";

/** Resumen del proyecto: "Canvas · Hoja 1920 × 1080 px" */
function describe(project: Project) {
  const mode = MODE_LABELS[project.mode];
  if (project.sheet.kind === "infinite") return `${mode} · Lienzo infinito`;
  if (project.mode === "pixel-art") {
    return `${mode} · ${project.width} × ${project.height} px`;
  }
  const { width, height, units } = project.size;
  return `${mode} · Hoja ${width} × ${height} ${UNIT_LABELS[units]}`;
}

export default function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { listColors, colorPage, setColorpage } = useColor();
  const { project, setProject, save, remove, close, leave } = useProject();
  // Mensaje de lo último que se hizo ("Guardado", "Error"...)
  const [status, setStatus] = useState<string | null>(null);
  // Eliminar pide 2 clics: el 1º solo arma el botón ("¿Seguro?")
  const [confirmDelete, setConfirmDelete] = useState(false);

  const time = () =>
    new Date().toLocaleTimeString("es", { timeStyle: "short" });
  const settings: UserSettings = { ...DEFAULT_SETTINGS, colorPage };

  // ---------- Proyecto ----------
  const saveProject = async () => {
    try {
      await save();
      setStatus(`Dibujo guardado en el navegador · ${time()}`);
    } catch {
      setStatus("No se pudo guardar el dibujo.");
    }
  };
  // Esc con el "¿Seguro?" puesto: cancela el borrado sin cerrar Ajustes
  useEscape(
    () => {
      setConfirmDelete(false);
      setStatus(null);
    },
    { inDialog: true, enabled: confirmDelete },
  );

  const deleteProject = async () => {
    // 1er clic: pide confirmación (borrar no se puede deshacer)
    if (!confirmDelete) {
      setConfirmDelete(true);
      setStatus("Pulsa otra vez para eliminar el dibujo del navegador.");
      return;
    }
    try {
      await remove();
      setConfirmDelete(false);
      setStatus(null);
      onClose(); // cierra Ajustes; detrás sale el diálogo de inicio
    } catch {
      setStatus("No se pudo eliminar el dibujo.");
    }
  };

  const downloadImage = async () => {
    if (!project) return;
    try {
      await downloadFile(
        await exportImage(project),
        `${fileName(project)}.png`,
        "image/png",
      );
    } catch {
      setStatus("No se pudo exportar la imagen.");
    }
  };

  const downloadProject = () => {
    if (!project) return;
    void downloadFile(
      JSON.stringify(project, null, 2),
      `${fileName(project)}.json`,
      "application/json",
    );
  };

  // Sin proyecto, el StartDialog vuelve a salir (Crear nuevo / Abrir guardado)
  const openOther = () => {
    onClose();
    leave(close); // avisa si hay cambios sin guardar
  };

  // ---------- Preferencias ----------
  const applySettings = (s: UserSettings) => setColorpage(s.colorPage);

  const importSettings = async (files: File[]) => {
    try {
      const data = await readFileJSON(files[0]);
      if (!isSettings(data)) throw new Error();
      applySettings(data);
      saveSettings(data);
      setStatus(`Ajustes cargados del equipo · ${time()}`);
    } catch {
      setStatus("Ese archivo no son ajustes de DottoSora.");
    }
  };

  const resetSettings = () => {
    applySettings(DEFAULT_SETTINGS);
    saveSettings(DEFAULT_SETTINGS);
    setStatus("Ajustes restablecidos.");
  };

  return (
    <div className="flex flex-col gap-4 max-h-[60dvh] overflow-y-auto -m-1 p-1 pr-4">
      {project && (
        <SectionPanel title="Proyecto">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Nombre</span>
            <input
              type="text"
              value={project.name}
              onChange={(e) => setProject({ ...project, name: e.target.value })}
              className={inputClass}
            />
          </label>
          <p className="text-xs text-muted">{describe(project)}</p>

          <div className="flex flex-wrap gap-3">
            <IconButton icon="save" onClick={saveProject}>
              Guardar (Ctrl+S)
            </IconButton>
            <IconButton
              icon="trash-2"
              pathSpray="/svg/layers-and-objects.svg"
              onClick={deleteProject}
            >
              {confirmDelete ? "¿Seguro? Pulsa otra vez" : "Eliminar"}
            </IconButton>
            <IconButton icon="download" onClick={downloadImage}>
              Imagen .png
            </IconButton>
            <IconButton icon="download" onClick={downloadProject}>
              Proyecto .json
            </IconButton>
            <IconButton icon="folder-open" onClick={openOther}>
              Nuevo / abrir otro
            </IconButton>
          </div>
          <p className="text-xs text-muted">
            «Nuevo / abrir otro» cierra este dibujo. Si tiene cambios sin
            guardar, te avisa antes.
          </p>
        </SectionPanel>
      )}

      <SectionPanel title="Color de fondo">
        <p className="text-xs text-muted">
          {project?.sheet.kind === "infinite"
            ? "Este lienzo es infinito: su fondo se cambia con el bote de pintura. Este color se usa en los dibujos con hoja."
            : "Lo que se ve alrededor de la hoja."}
        </p>
        <div className="grid grid-cols-5">
          {listColors.map((color) => (
            <ColorPill
              checked={colorPage === color.color}
              checkedOption={setColorpage}
              color={color.color}
              name={color.name}
              key={color.name}
            />
          ))}
        </div>
      </SectionPanel>

      <SectionPanel title="Preferencias">
        <p className="text-xs text-muted">
          «guardar» las deja en este navegador. Para llevarlas a otro equipo,
          expórtalas.
        </p>
        <div className="flex flex-wrap gap-3">
          <IconButton
            icon="download"
            onClick={() =>
              void downloadFile(
                JSON.stringify(settings, null, 2),
                "dottosora-ajustes.json",
                "application/json",
              )
            }
          >
            Exportar ajustes
          </IconButton>
          <InputFile
            label="Importar ajustes"
            accept=".json,application/json"
            icon="folder-open"
            onFiles={importSettings}
            className="[--px-corner:3px] [--px-border:2px] px-3.5 py-2 gap-2"
          />
          <IconButton icon="x" onClick={resetSettings}>
            Restablecer
          </IconButton>
        </div>
      </SectionPanel>

      {status && (
        <p role="status" className="text-sm text-ice">
          {status}
        </p>
      )}
    </div>
  );
}
