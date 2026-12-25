// Formulario de "Crear nuevo": opciones comunes + las del modo.
import { useState } from "react";
import { useColor } from "@/context/color-context";
import {
  DEFAULT_NAME,
  createProject,
  projectName,
} from "@/project/presets";
import type { Mode, Project } from "@/project/types";
import { Field, Segmented, Swatches, inputClass } from "../fields";
import { CanvasFields, PixelArtFields, VectorialFields } from "./mode-fields";

export default function NewProjectForm({
  mode,
  onBack,
  onCreate,
}: {
  mode: Mode;
  onBack: () => void;
  onCreate: (project: Project) => void;
}) {
  const { listColors, colorPage } = useColor();
  // Borrador: se va editando y solo se usa al pulsar "Crear"
  const [draft, setDraft] = useState<Project>(() => createProject(mode));

  // Pixel Art también permite hoja transparente
  const sheetColors =
    mode === "pixel-art"
      ? [...listColors, { name: "transparente", color: "transparent" }]
      : listColors;

  // Va dentro de "Más opciones" de cada modo
  const background = (
    <Field label={draft.sheet.kind === "normal" ? "Hoja (fondo)" : "Fondo del lienzo"} group>
      <Swatches
        value={draft.sheet.color}
        colors={sheetColors}
        onChange={(color) => setDraft({ ...draft, sheet: { ...draft.sheet, color } })}
      />
    </Field>
  );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault(); // un <form> recargaría la página
        const now = Date.now();
        // La fecha se pega al nombre aquí, en el momento de crear
        onCreate({
          ...draft,
          name: projectName(draft.name, now),
          createdAt: now,
          updatedAt: now,
        });
      }}
    >
      {/* Zona con scroll: el formulario puede ser más alto que la pantalla */}
      <div className="flex flex-col gap-4 max-h-[65dvh] overflow-y-auto -m-1 p-1 pr-4">
        <Field label="Nombre">
          <input
            type="text"
            value={draft.name}
            placeholder={DEFAULT_NAME}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className={inputClass}
          />
          {/* Vista previa de cómo quedará (vacío = "Sin título") */}
          <span className="text-xs text-muted">
            Se guardará como: {projectName(draft.name, Date.now())}
          </span>
        </Field>

        <Field label="Lienzo" group>
          <Segmented
            value={draft.sheet.kind}
            options={[
              { value: "normal", label: "Normal (hoja)" },
              { value: "infinite", label: "Infinito" },
            ]}
            onChange={(kind) => setDraft({ ...draft, sheet: { ...draft.sheet, kind } })}
          />
          <span className="text-xs text-muted">
            {draft.sheet.kind === "normal"
              ? "Hoja en el centro; solo se pinta dentro. Fuera se ve el color de Ajustes."
              : "Sin bordes. Pide más al equipo. El fondo se cambia luego con el bote de pintura."}
          </span>
        </Field>

        {/* Fuera de "Más opciones" para que el aviso se vea siempre */}
        {draft.sheet.kind === "normal" && draft.sheet.color === colorPage && (
          <span className="text-xs text-accent">
            La hoja es del mismo color que el exterior: no se verá su borde.
            Cambia el fondo en "Más opciones".
          </span>
        )}

        {/* Opciones del modo. setDraft vale como onChange de cada uno */}
        {draft.mode === "canvas" && (
          <CanvasFields project={draft} onChange={setDraft}>{background}</CanvasFields>
        )}
        {draft.mode === "vectorial" && (
          <VectorialFields project={draft} onChange={setDraft}>{background}</VectorialFields>
        )}
        {draft.mode === "pixel-art" && (
          <PixelArtFields project={draft} onChange={setDraft}>{background}</PixelArtFields>
        )}
      </div>

      <div className="flex justify-between gap-3">
        <button type="button" onClick={onBack} className="dialog-box px-5 py-2.5 clic-btn cursor-pointer">
          Volver
        </button>
        <button type="submit" className="dialog-box px-5 py-2.5 clic-btn cursor-pointer [--dialog-bg:var(--color-deep)]">
          Crear
        </button>
      </div>
    </form>
  );
}
