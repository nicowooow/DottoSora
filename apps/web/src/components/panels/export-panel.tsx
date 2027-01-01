// Exportar: qué parte del dibujo, en qué formato y de qué tamaño.
import { useEffect, useRef, useState } from "react";
import type { Rect } from "@dottosora/core";
import type { Clip } from "@dottosora/tools";
import DraftNumber from "../inputs/draft-number";
import { Field, inputClass, NumberInput, Segmented } from "../forms/fields";
import { IconButton } from "../ui/icon-button";
import {
  allowedScale, exportImage, exportSvg, fileName, type ImageFormat,
} from "@/project/export-image";
import { exportPdf, pdfScale } from "@/project/export-pdf";
import { useLibrary } from "@/project/use-library";
import { toPixelDoc, toSceneDoc } from "@/drawing/project-doc";
import {
  defaultFrame, frameArea, loadProjectImages, paintProject, type Frame,
} from "@/project/paint-project";
import { withOnlyClip, withOnlyLayers } from "@/project/project-part";
import type { Project } from "@/project/types";
import { downloadFile } from "@utils/file";
import { painted, useBusy } from "@utils/use-busy";

type Format = ImageFormat | "pdf" | "svg" | "json";
type What = "all" | "drawn" | "area" | "selection";

// Pixel Art a su tamaño real saldría a 32 × 32: se ofrece mucho más grande
const SCALES = { "pixel-art": [1, 4, 8, 16, 32], canvas: [0.5, 1, 2, 4], vectorial: [0.5, 1, 2, 4] };
const EXTENSION: Record<Format, string> = { png: "png", jpeg: "jpg", webp: "webp", pdf: "pdf", svg: "svg", json: "json" };

const NOTES: Partial<Record<Format, string>> = {
  jpeg: "Pesa poco, pero no admite transparencia: lo vacío sale en blanco.",
  pdf: "Una página del tamaño de cada dibujo, para imprimir o enviar. Va como imagen: cuanta más resolución, más nítido al ampliar.",
  svg: "Se puede ampliar sin perder calidad. La textura del lápiz y la tiza sale lisa, y una fuente tuya solo se ve donde esté instalada.",
  json: "El dibujo entero, con sus capas, para volver a abrirlo aquí. Tus pinceles y fuentes no van dentro: en otro equipo hay que subirlos también.",
};

export default function ExportPanel({
  project,
  clip,
  zone,
  onPickZone,
}: {
  project: Project;
  /** Lo seleccionado; null = nada */
  clip: Clip | null;
  /** La zona marcada sobre el dibujo; null = aún ninguna */
  zone: Rect | null;
  /** Dejar que la marque */
  onPickZone: () => void;
}) {
  const pixelArt = project.mode === "pixel-art";
  const [name, setName] = useState(project.name);
  const [format, setFormat] = useState<Format>("png");
  const [what, setWhat] = useState<What>(clip ? "selection" : "all");
  /** null = sin tocar: un poco de aire solo con todo lo dibujado */
  const [ownMargin, setMargin] = useState<number | null>(null);
  const [scale, setScale] = useState(pixelArt ? 8 : 1);
  const [background, setBackground] = useState<"sheet" | "none">(clip ? "none" : "sheet");
  const [quality, setQuality] = useState(0.9);
  const [busy, run] = useBusy();
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);

  /** Los demás dibujos que van en el mismo PDF */
  const [pageIds, setPageIds] = useState<ReadonlySet<string>>(new Set());
  const library = useLibrary(project.mode, format === "pdf");
  const folderId = library.projects.find((p) => p.id === project.id)?.folderId ?? null;
  const siblings = library.projects
    .filter((p) => p.id !== project.id && !p.deletedAt && (p.folderId ?? null) === folderId)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const pages = siblings.filter((p) => pageIds.has(p.id));

  const layers = (project.mode === "pixel-art" ? toPixelDoc(project) : toSceneDoc(project)).layers;
  const [layerIds, setLayerIds] = useState<ReadonlySet<string>>(
    () => new Set(layers.filter((l) => l.visible).map((l) => l.id)),
  );

  const infinite = project.sheet.kind === "infinite";
  // Si se echó atrás al marcar la zona, sigue siendo todo
  const shown = what === "area" && !zone ? "all" : what;
  const margin = ownMargin ?? (shown === "all" ? defaultFrame(project).margin : 0);
  const frame: Frame = {
    what: shown === "area" ? zone! : shown === "all" ? "all" : "drawn",
    margin,
  };
  const transparent = background === "none" && format !== "jpeg";
  const part = what === "selection" && clip ? withOnlyClip(project, clip) : withOnlyLayers(project, layerIds);
  const { area } = frameArea(part, frame);
  const real = allowedScale(scale, area);
  const size = { width: Math.round(area.width * real), height: Math.round(area.height * real) };
  const empty = what !== "selection" && layerIds.size === 0;

  /** El otro lado va detrás: nunca se deforma */
  const changeSize = (side: "width" | "height", value: number) => {
    if (value < 1 || area[side] === 0) return;
    const next = value / area[side];
    // Las celdas tienen que medir píxeles enteros
    setScale(pixelArt ? Math.max(1, Math.round(next)) : next);
  };

  const save = async () => {
    setStatus({ text: "Preparando…" });
    await painted(); // un dibujo grande atasca la página: que antes se vea el aviso
    const file = `${fileName(name)}.${EXTENSION[format]}`;
    try {
      if (format === "json") {
        await downloadFile(JSON.stringify(project, null, 2), file, "application/json");
      } else if (format === "svg") {
        if (part.mode === "pixel-art") return;
        await downloadFile(await exportSvg(part, { transparent, frame }), file, "image/svg+xml");
      } else if (format === "pdf") {
        await downloadFile(await exportPdf([
          { project: part, scale, transparent, frame },
          ...pages.map((p) => ({ project: p, scale: pdfScale(p), transparent, frame: defaultFrame(p) })),
        ]), file, "application/pdf");
      } else {
        const image = await exportImage(part, { format, scale, transparent, frame, quality });
        await downloadFile(image, file, image.type);
      }
      setStatus({ text: `Descargado: ${file}` });
    } catch {
      setStatus({ text: "No se pudo exportar. Prueba con un tamaño menor u otro formato.", error: true });
    }
  };

  const formats: { value: Format; label: string }[] = [
    { value: "png", label: "PNG" },
    { value: "jpeg", label: "JPG" },
    { value: "webp", label: "WebP" },
    { value: "pdf", label: "PDF" },
    ...(project.mode === "vectorial" ? [{ value: "svg" as const, label: "SVG" }] : []),
    { value: "json", label: "Proyecto" },
  ];
  const isImage = format !== "json" && format !== "svg";

  return (
    <>
      <div className="flex flex-col gap-4 max-h-[60dvh] overflow-y-auto -m-1 p-1 pr-4">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted">Nombre del archivo</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </label>
        <Field label="Formato" group>
          <Segmented value={format} options={formats} onChange={setFormat} />
        </Field>
        {NOTES[format] && <p className="text-xs text-muted">{NOTES[format]}</p>}

        {format !== "json" && (
          <>
            <Field label="Qué se exporta" group>
              <Segmented
                value={shown}
                options={[
                  { value: "all", label: infinite ? "Todo lo dibujado" : "La hoja entera" },
                  ...(infinite ? [] : [{ value: "drawn" as const, label: "Justo lo dibujado" }]),
                  { value: "area", label: "Elegir una zona" },
                  ...(clip ? [{ value: "selection" as const, label: "Lo seleccionado" }] : []),
                ]}
                onChange={(next) => {
                  setWhat(next);
                  if (next === "area") onPickZone();
                }}
              />
              {shown === "area" && (
                <button
                  type="button"
                  onClick={onPickZone}
                  className="self-start pt-2 text-sm text-muted hover:text-fg underline cursor-pointer"
                >
                  Marcar otra zona
                </button>
              )}
            </Field>
            <Field label={pixelArt ? "Margen alrededor, en celdas" : "Margen alrededor, en px"}>
              <NumberInput
                value={margin}
                min={0}
                onChange={(n) => setMargin(Math.min(2000, Math.max(0, Math.round(n))))}
              />
            </Field>
            {what !== "selection" && layers.length > 1 && (
              <Field label="Capas" group>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {layers.toReversed().map((layer) => (
                    <label key={layer.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={layerIds.has(layer.id)}
                        onChange={(e) => {
                          const next = new Set(layerIds);
                          if (e.target.checked) next.add(layer.id);
                          else next.delete(layer.id);
                          setLayerIds(next);
                        }}
                        className="accent-glow"
                      />
                      {layer.name}
                    </label>
                  ))}
                </div>
              </Field>
            )}
            {format !== "jpeg" && project.sheet.color !== "transparent" && (
              <Field label="Fondo" group>
                <Segmented
                  value={background}
                  options={[
                    { value: "sheet", label: "El del dibujo" },
                    { value: "none", label: "Transparente" },
                  ]}
                  onChange={setBackground}
                />
              </Field>
            )}
          </>
        )}
        {isImage && (
          <Field label={format === "pdf" ? "Resolución" : "Tamaño"} group>
            <Segmented
              value={String(scale)}
              options={SCALES[project.mode].map((n) => ({ value: String(n), label: n < 1 ? "Mitad" : `×${n}` }))}
              onChange={(n) => setScale(Number(n))}
            />
            <div className="grid grid-cols-2 gap-2 pt-2 max-w-72">
              <DraftNumber label="Ancho" value={size.width} onCommit={(v) => changeSize("width", v)} />
              <DraftNumber label="Alto" value={size.height} onCommit={(v) => changeSize("height", v)} />
            </div>
            {real < scale && (
              <p className="text-xs text-muted">Es lo más grande que admite el navegador.</p>
            )}
          </Field>
        )}
        {format === "pdf" && siblings.length > 0 && (
          <Field label="Añadir más páginas, después de esta" group>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {siblings.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pageIds.has(p.id)}
                    onChange={(e) => {
                      const next = new Set(pageIds);
                      if (e.target.checked) next.add(p.id);
                      else next.delete(p.id);
                      setPageIds(next);
                    }}
                    className="accent-glow"
                  />
                  {p.name}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted">Los dibujos de su misma carpeta, en orden de nombre. Salen enteros, como estén guardados.</p>
          </Field>
        )}
        {(format === "jpeg" || format === "webp") && (
          <Field label={`Calidad: ${Math.round(quality * 100)}%`}>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={quality}
              onChange={(e) => setQuality(e.target.valueAsNumber)}
              className="i-range w-full"
            />
          </Field>
        )}
        {format !== "json" && (
          <Preview project={part} frame={frame} transparent={transparent} white={format === "jpeg"} />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {!(empty && format !== "json") && (
          <IconButton icon="download" busy={busy} onClick={() => void run(save)}>
            {busy ? "Exportando…" : isImage ? `Exportar ${size.width} × ${size.height} px` : "Exportar"}
          </IconButton>
        )}
        {empty && format !== "json" && <p className="text-sm text-muted">Elige al menos una capa.</p>}
        {status && (
          <p role="status" className={`text-sm ${status.error ? "text-error" : "text-ice"}`}>{status.text}</p>
        )}
      </div>
    </>
  );
}

/** Cómo quedará. Los cuadros son lo transparente */
function Preview({
  project,
  frame,
  transparent,
  white,
}: {
  project: Project;
  frame: Frame;
  transparent: boolean;
  white: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Sin lista de dependencias: project es nuevo cada vez que cambia una opción
  useEffect(() => {
    let stopped = false;
    void loadProjectImages(project).then(() => {
      if (stopped || !canvasRef.current) return;
      paintProject(
        canvasRef.current,
        project,
        ({ width, height }) => {
          const fit = 480 / Math.max(width, height);
          return project.mode === "pixel-art" ? Math.max(1, Math.floor(fit)) : Math.min(2, fit);
        },
        { transparent, frame },
      );
    });
    return () => {
      stopped = true;
    };
  });

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Vista previa"
      className="self-center max-w-full max-h-52 border-2 border-deep"
      style={{
        background: white
          ? "#fff"
          : "repeating-conic-gradient(#3A3F47 0 25%, #2A2E35 0 50%) 0 0 / 16px 16px",
      }}
    />
  );
}
