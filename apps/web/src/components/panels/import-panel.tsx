// Importar en el dibujo abierto: imágenes (a una capa nueva o a la actual) y
// otros proyectos de DottoSora (sus capas, o como dibujo aparte).
import { useState } from "react";
import type { Layers } from "@dottosora/tools";
import { toPixelDoc, toSceneDoc } from "@/drawing/project-doc";
import { materialUrl, useMaterials } from "@/materials/library";
import type { ImageMaterial } from "@/materials/types";
import { isProject, MODE_LABELS } from "@/project/presets";
import type { Project } from "@/project/types";
import { saveProject } from "@/storage/projects-db";
import { readFileJSON } from "@utils/file";
import { Field, NumberInput, Segmented } from "../forms/fields";
import InputFile from "../inputs/input-file";
import { IconButton } from "../ui/icon-button";

export type ImageImport = {
  ownLayer: boolean;
  /** Canvas y Vectorial: a su tamaño, aunque se salga de la hoja */
  original: boolean;
  /** Pixel Art: celdas de ancho. Sin valor = las que quepan */
  cellsWide?: number;
};

const isJson = (file: File) => file.type === "application/json" || /\.json$/i.test(file.name);

export default function ImportPanel({
  project,
  layers,
  onImage,
  onDone,
}: {
  project: Project;
  layers: Layers;
  onImage: (file: File, options: ImageImport) => Promise<void>;
  onDone: (message: string) => void;
}) {
  const pixelArt = project.mode === "pixel-art";
  const mine = useMaterials("image", project.mode);
  const [images, setImages] = useState<File[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [where, setWhere] = useState<"new" | "current">("new");
  const [size, setSize] = useState<"fit" | "own">("fit");
  const [cells, setCells] = useState(32);
  const [how, setHow] = useState<"layers" | "apart">("layers");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = async (files: File[]) => {
    setError(null);
    const found = await Promise.all(files.filter(isJson).map((f) => readFileJSON(f).catch(() => null)));
    const valid = found.filter(isProject);
    setProjects(valid);
    setImages(files.filter((f) => !isJson(f)));
    if (valid.length < found.length) setError("Algún .json no es un dibujo de DottoSora: no se importará.");
  };

  /** Una de Extras → Materiales */
  const chooseMine = ({ image, name }: ImageMaterial) => {
    setError(null);
    setProjects([]);
    setImages([new File([image], name, { type: image.type })]);
  };

  // Las capas solo se pueden juntar entre dibujos del mismo tipo de contenido
  const fits = (p: Project) => (p.mode === "pixel-art") === pixelArt;
  const canMix = projects.length > 0 && projects.every(fits);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      for (const file of images) {
        await onImage(file, {
          ownLayer: where === "new",
          original: size === "own",
          cellsWide: size === "own" ? cells : undefined,
        });
      }
      for (const p of projects) {
        if (canMix && how === "layers") {
          layers.addFrom((p.mode === "pixel-art" ? toPixelDoc(p) : toSceneDoc(p)).layers);
        } else {
          await saveProject({
            ...p,
            id: crypto.randomUUID(), // aparte, sin pisar otro que ya esté
            folderId: null, openedAt: undefined, deletedAt: undefined, webUpdatedAt: undefined,
          });
        }
      }
    } catch (e) {
      setBusy(false);
      const blocked = layers.blocked();
      return setError(blocked && e instanceof Error && e.message === blocked ? `${blocked}.` : "Uno de los archivos no se puede leer.");
    }
    const apart = projects.length > 0 && !(canMix && how === "layers");
    onDone(apart ? `Guardado en la galería de ${[...new Set(projects.map((p) => MODE_LABELS[p.mode]))].join(" y ")}` : "Importado");
  };

  const count = images.length + projects.length;

  return (
    <div className="flex flex-col gap-4 max-h-[60dvh] overflow-y-auto -m-1 p-1 pr-4">
      <InputFile
        label="Elegir imágenes o proyectos"
        accept="image/*,.json,application/json"
        multiple
        icon="image-plus"
        onFiles={(files) => void choose(files)}
      />
      {mine.length > 0 && (
        <Field label="O una de tus imágenes" group>
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
            {mine.map((m) => (
              <button
                key={m.id}
                type="button"
                title={m.name}
                aria-label={m.name}
                aria-pressed={images[0]?.name === m.name}
                onClick={() => chooseMine(m)}
                className="size-16 p-1 bg-night border-2 border-deep hover:border-ocean aria-pressed:border-ice cursor-pointer outline-none focus-visible:border-glow"
              >
                <img src={materialUrl(m)} alt="" loading="lazy" className="size-full object-contain" />
              </button>
            ))}
          </div>
        </Field>
      )}
      {count === 0 && (
        <p className="text-xs text-muted">
          Imágenes (PNG, JPG, WebP, GIF, SVG) y dibujos de DottoSora (.json).
        </p>
      )}

      {images.length > 0 && (
        <>
          <Field label="Poner la imagen en" group>
            <Segmented
              value={where}
              options={[
                { value: "new", label: "Una capa nueva" },
                { value: "current", label: "La capa actual" },
              ]}
              onChange={setWhere}
            />
          </Field>
          <Field label="Tamaño" group>
            <Segmented
              value={size}
              options={[
                { value: "fit", label: "Que quepa" },
                { value: "own", label: pixelArt ? "Elegir ancho" : "El original" },
              ]}
              onChange={setSize}
            />
          </Field>
          {pixelArt && size === "own" && (
            <Field label="Ancho en píxeles del dibujo">
              <NumberInput value={cells} onChange={(n) => setCells(Math.max(1, Math.min(512, Math.round(n))))} />
            </Field>
          )}
        </>
      )}

      {canMix && (
        <Field label="Con el proyecto" group>
          <Segmented
            value={how}
            options={[
              { value: "layers", label: "Añadir sus capas aquí" },
              { value: "apart", label: "Guardarlo como dibujo aparte" },
            ]}
            onChange={setHow}
          />
        </Field>
      )}
      {projects.length > 0 && !canMix && (
        <p className="text-xs text-muted">
          Es de otro tipo de dibujo: se guardará aparte, en su galería.
        </p>
      )}

      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {count > 0 && !busy && (
        <div>
          <IconButton icon="download" onClick={() => void run()}>
            {count === 1 ? "Importar" : `Importar ${count} archivos`}
          </IconButton>
        </div>
      )}
      {busy && <p role="status" className="text-sm text-muted">Importando…</p>}
    </div>
  );
}
