// Contenido del dialog de Ajustes: Proyecto · Color de fondo · Cursor · Rendimiento
import type { Layers } from "@dottosora/tools";
import { useEscape } from "@utils/use-escape";
import { useBusy } from "@utils/use-busy";
import { useState, type MouseEvent } from "react";
import ColorPill from "../ui/color-pill";
import { Field, inputClass, Segmented } from "../forms/fields";
import { useColor } from "@/context/color-context";
import { useProject } from "@/context/project-context";
import { setCursorSettings, useCursorSettings } from "@/settings/cursors";
import { needsRestart, setGraphicsChoice, useGraphicsChoice, usePainter } from "@/settings/graphics";
import { MODE_LABELS, UNIT_LABELS } from "@/project/presets";
import { outsideColor } from "@/project/sheet";
import type { Project } from "@/project/types";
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

export default function SettingsPanel({
  layers,
  onClose,
}: {
  layers: Layers;
  onClose: () => void;
}) {
  const { listColors } = useColor();
  const cursors = useCursorSettings();
  const graphics = useGraphicsChoice();
  const painter = usePainter();
  const { project, setProject, save, saveName, remove, close, leave } = useProject();
  const [busy, run] = useBusy();
  // Mensaje de lo último que se hizo ("Guardado", "Error"...)
  const [status, setStatus] = useState<string | null>(null);
  // Eliminar pide 2 clics: el 1º solo arma el botón ("¿Seguro?")
  const [confirmDelete, setConfirmDelete] = useState(false);

  const time = () =>
    new Date().toLocaleTimeString("es", { timeStyle: "short" });

  // ---------- Fondo ----------
  /** Con hoja normal hay dos colores; un lienzo infinito es todo hoja */
  const [target, setTarget] = useState<"sheet" | "outside">("sheet");
  const isOutside = project?.sheet.kind === "normal" && target === "outside";
  const background = project ? (isOutside ? outsideColor(project) : project.sheet.color) : "";
  const changeBackground = (color: string) => {
    if (!isOutside) return layers.setBackground(color);
    setProject((p) => p && { ...p, sheet: { ...p.sheet, outside: color } });
  };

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
    try {
      await remove();
      setConfirmDelete(false);
      setStatus(null);
      onClose(); // cierra Ajustes; detrás sale la galería
    } catch {
      setStatus("No se pudo eliminar el dibujo.");
    }
  };
  const onDelete = (e: MouseEvent) => {
    // 1er clic: pide confirmación, porque también cierra el dibujo
    if (!confirmDelete) {
      setConfirmDelete(true);
      setStatus("Pulsa otra vez para mandar el dibujo a la papelera.");
      return;
    }
    if (e.detail > 1) return; // un doble clic no es confirmar
    void run(deleteProject);
  };

  // Sin proyecto vuelve a salir la galería
  const openOther = () => {
    onClose();
    leave(close); // avisa si hay cambios sin guardar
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
              onBlur={() =>
                saveName().catch(() => setStatus("No se pudo guardar el nombre."))
              }
              className={inputClass}
            />
          </label>
          <p className="text-xs text-muted">{describe(project)}</p>

          <div className="flex flex-wrap gap-3">
            <IconButton icon="save" busy={busy} onClick={() => void run(saveProject)}>
              Guardar (Ctrl+S)
            </IconButton>
            <IconButton
              icon="trash-2"
              pathSpray="/svg/layers-and-objects.svg"
              busy={busy}
              onClick={onDelete}
            >
              {confirmDelete ? "¿Seguro? Pulsa otra vez" : "Eliminar"}
            </IconButton>
            <IconButton icon="folder-open" onClick={openOther}>
              Nuevo / abrir otro
            </IconButton>
          </div>
          {/* Junto a los botones: al final del panel no se veía sin bajar */}
          {status && (
            <p role="status" className="text-sm text-ice">
              {status}
            </p>
          )}
          <p className="text-xs text-muted">
            «Nuevo / abrir otro» cierra este dibujo. Si tiene cambios sin
            guardar, te avisa antes.
          </p>
        </SectionPanel>
      )}

      {project && (
        <SectionPanel title="Color de fondo">
          {project.sheet.kind === "normal" && (
            <Segmented
              value={target}
              options={[
                { value: "sheet", label: "La hoja" },
                { value: "outside", label: "Alrededor" },
              ]}
              onChange={setTarget}
            />
          )}
          <p className="text-xs text-muted">Solo cambia en este dibujo.</p>
          <div className="grid grid-cols-5">
            {listColors.map(({ name, color }) => (
              <ColorPill
                checked={background.toLowerCase() === color.toLowerCase()}
                checkedOption={changeBackground}
                color={color}
                name={name}
                key={name}
              />
            ))}
          </div>
        </SectionPanel>
      )}

      <SectionPanel title="Cursor">
        <Segmented
          value={cursors.theme}
          options={[
            { value: "own", label: "DottoSora" },
            { value: "system", label: "Del sistema" },
          ]}
          onChange={(theme) => setCursorSettings({ theme })}
        />
        {cursors.theme === "own" && (
          <Field label="Al dibujar a mano" group>
            <Segmented
              value={cursors.draw}
              options={[
                { value: "crosshair", label: "Cruz" },
                { value: "pen", label: "Lápiz" },
              ]}
              onChange={(draw) => setCursorSettings({ draw })}
            />
          </Field>
        )}
        <p className="text-xs text-muted">Vale para toda la app.</p>
      </SectionPanel>

      <SectionPanel title="Rendimiento">
        <Field label="Pintar el dibujo con" group>
          <Segmented
            value={graphics}
            options={[
              { value: "auto", label: "Automático" },
              { value: "gpu", label: "Tarjeta gráfica" },
              { value: "cpu", label: "Procesador" },
            ]}
            onChange={setGraphicsChoice}
          />
        </Field>
        <p className="text-xs text-muted">
          {graphics === "auto" && "Usa la gráfica si es dedicada; si no, el procesador. "}
          {graphics === "gpu" && "Lo más fluido, pero gasta más batería. "}
          {graphics === "cpu" && "Lo más compatible. "}
          Ahora pinta {painter === "gpu" ? "la gráfica" : "el procesador"}.
        </p>
        {needsRestart(graphics) && (
          <p className="text-xs text-ice">
            Cierra y vuelve a abrir DottoSora para terminar de aplicarlo.
          </p>
        )}
      </SectionPanel>
    </div>
  );
}
