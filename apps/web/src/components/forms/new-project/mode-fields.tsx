// Opciones propias de cada modo.
// "Sí" de tu lista = visible siempre · "Opcional" = dentro de "Más opciones"
import type { ReactNode } from "react";
import { PALETTES, PIXEL_TEMPLATES, UNIT_LABELS } from "@/project/presets";
import type {
  CanvasProject,
  ColorProfile,
  GridKind,
  PaletteId,
  PixelArtProject,
  PixelColorMode,
  Units,
  VectorialProject,
} from "@/project/types";
import { Field, MoreOptions, NumberInput, Segmented, Select } from "../fields";
import SizeFields from "./size-fields";

// ---------- Canvas ----------
export function CanvasFields({
  project,
  onChange,
  children,
}: {
  project: CanvasProject;
  onChange: (project: CanvasProject) => void;
  /** Opciones comunes que van al principio de "Más opciones" */
  children?: ReactNode;
}) {
  return (
    <>
      {/* Con lienzo infinito no hay tamaño */}
      {project.sheet.kind === "normal" && (
        <SizeFields
          size={project.size}
          onChange={(size) => onChange({ ...project, size })}
        />
      )}
      <MoreOptions>
        {children}
        <Field label="Perfil de color">
          <Select<ColorProfile>
            value={project.colorProfile}
            options={[
              { value: "srgb", label: "sRGB (estándar)" },
              { value: "display-p3", label: "Display P3 (colores más vivos)" },
            ]}
            onChange={(colorProfile) => onChange({ ...project, colorProfile })}
          />
        </Field>
      </MoreOptions>
    </>
  );
}

// ---------- Vectorial ----------
export function VectorialFields({
  project,
  onChange,
  children,
}: {
  project: VectorialProject;
  onChange: (project: VectorialProject) => void;
  /** Opciones comunes que van al principio de "Más opciones" */
  children?: ReactNode;
}) {
  return (
    <>
      {project.sheet.kind === "normal" && (
        <SizeFields
          size={project.size}
          onChange={(size) => onChange({ ...project, size })}
        />
      )}
      <MoreOptions>
        {children}
        <Field label="Cuadrícula" group>
          <Segmented<GridKind>
            value={project.grid}
            options={[
              { value: "none", label: "Ninguna" },
              { value: "dots", label: "Puntos" },
              { value: "lines", label: "Líneas" },
              { value: "isometric", label: "Isométrica" },
            ]}
            onChange={(grid) => onChange({ ...project, grid })}
          />
        </Field>
        <div className="flex flex-wrap gap-3">
          {project.grid !== "none" && (
            <Field label="Separación de la cuadrícula">
              <NumberInput
                value={project.gridSpacing}
                step={0.5}
                onChange={(gridSpacing) => onChange({ ...project, gridSpacing })}
              />
            </Field>
          )}
          {/* Con hoja normal las unidades ya están arriba, junto al tamaño */}
          {project.sheet.kind === "infinite" && (
            <Field label="Unidades">
              <Select<Units>
                value={project.size.units}
                options={(Object.keys(UNIT_LABELS) as Units[]).map((u) => ({
                  value: u,
                  label: UNIT_LABELS[u],
                }))}
                onChange={(units) =>
                  onChange({ ...project, size: { ...project.size, units } })
                }
              />
            </Field>
          )}
          <Field label="Escala">
            <Select
              value={project.scale}
              options={["1:1", "1:2", "1:5", "1:10", "1:50", "1:100", "2:1"].map(
                (s) => ({ value: s, label: s }),
              )}
              onChange={(scale) => onChange({ ...project, scale })}
            />
          </Field>
        </div>
      </MoreOptions>
    </>
  );
}

// ---------- Pixel Art ----------
export function PixelArtFields({
  project,
  onChange,
  children,
}: {
  project: PixelArtProject;
  onChange: (project: PixelArtProject) => void;
  /** Opciones comunes que van al principio de "Más opciones" */
  children?: ReactNode;
}) {
  const palette = PALETTES[project.palette];
  const template =
    PIXEL_TEMPLATES.find(
      (t) => t.width === project.width && t.height === project.height,
    )?.name ?? "custom";

  return (
    <>
      {project.sheet.kind === "normal" && (
        <>
          <Field label="Plantilla" group>
            <Segmented
              value={template}
              options={PIXEL_TEMPLATES.map((t) => ({ value: t.name, label: t.name }))}
              onChange={(name) => {
                const t = PIXEL_TEMPLATES.find((t) => t.name === name);
                if (t) onChange({ ...project, width: t.width, height: t.height });
              }}
            />
          </Field>
          <div className="flex gap-3">
            <Field label="Ancho (px)">
              <NumberInput
                value={project.width}
                onChange={(width) => onChange({ ...project, width })}
              />
            </Field>
            <Field label="Alto (px)">
              <NumberInput
                value={project.height}
                onChange={(height) => onChange({ ...project, height })}
              />
            </Field>
          </div>
        </>
      )}

      <Field label="Paleta">
        <Select<PaletteId>
          value={project.palette}
          options={(Object.keys(PALETTES) as PaletteId[]).map((id) => ({
            value: id,
            label: PALETTES[id].name,
          }))}
          onChange={(paletteId) => onChange({ ...project, palette: paletteId })}
        />
      </Field>
      {/* Vista previa de los colores de la paleta */}
      {palette.colors.length > 0 && (
        <div className="flex flex-wrap gap-0.5">
          {palette.colors.map((c) => (
            <span key={c} className="size-4" style={{ backgroundColor: c }} title={c} />
          ))}
        </div>
      )}

      <MoreOptions>
        {children}
        <Field label="Modo de color">
          <Select<PixelColorMode>
            value={project.colorMode}
            options={[
              { value: "rgba", label: "RGBA (con transparencia)" },
              { value: "indexed", label: "Indexado (solo colores de la paleta)" },
              { value: "grayscale", label: "Escala de grises" },
            ]}
            onChange={(colorMode) => onChange({ ...project, colorMode })}
          />
        </Field>

        <Field label="Cuadrícula de tiles" group>
          <Segmented
            value={String(project.tileSize ?? "none")}
            options={[
              { value: "none", label: "No" },
              { value: "8", label: "8 px" },
              { value: "16", label: "16 px" },
              { value: "32", label: "32 px" },
            ]}
            onChange={(v) =>
              onChange({ ...project, tileSize: v === "none" ? null : Number(v) })
            }
          />
        </Field>

        <Field label="Animación" group>
          <Segmented
            value={project.animation ? "yes" : "no"}
            options={[
              { value: "no", label: "No" },
              { value: "yes", label: "Sí" },
            ]}
            onChange={(v) =>
              onChange({
                ...project,
                animation: v === "yes" ? { frames: 8, fps: 12 } : null,
              })
            }
          />
        </Field>
        {project.animation && (
          <div className="flex gap-3">
            <Field label="Frames">
              <NumberInput
                value={project.animation.frames}
                onChange={(frames) =>
                  onChange({ ...project, animation: { ...project.animation!, frames } })
                }
              />
            </Field>
            <Field label="FPS">
              <NumberInput
                value={project.animation.fps}
                onChange={(fps) =>
                  onChange({ ...project, animation: { ...project.animation!, fps } })
                }
              />
            </Field>
          </div>
        )}
      </MoreOptions>
    </>
  );
}
