// Extras → Materiales: subir y organizar pinceles, fuentes e imágenes, y las piezas guardadas.
import { useState, type ReactNode } from "react";
import EditableText from "@components/inputs/editable-text";
import InputFile from "@components/inputs/input-file";
import { Field, inputClass, Segmented } from "@components/forms/fields";
import { IconButton } from "@components/ui/icon-button";
import { PiecePreview } from "@components/ui/piece-preview";
import { MenuItem, PopoverMenu } from "@components/ui/popover-menu";
import {
  addMaterial, changeMaterial, freeFamily, hasInstalledFont, materialUrl, removeMaterial, useMaterials,
} from "@/materials/library";
import {
  baseName, canListFonts, isInstalled, listInstalledFonts, readBrushFile, readImageFile,
} from "@/materials/read-files";
import type { Material, MaterialKind } from "@/materials/types";
import { MODE_LABELS } from "@/project/presets";
import type { Mode } from "@/project/types";
import { useBusy } from "@utils/use-busy";
import { shortcutLabel, useShortcutKeys } from "@/settings/shortcuts";

const grid = "grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3";
const title = "font-silk text-ice";

/** Lo que no se puede abrir, y qué hacer en su lugar */
function unreadable(file: File) {
  if (/\.(ai|ait)$/i.test(file.name)) {
    return `«${file.name}»: los .ai solo los abre Illustrator. Guarda el pincel desde allí como SVG o PNG y súbelo.`;
  }
  return `«${file.name}» no se puede leer.`;
}

export default function MaterialsPanel({ mode }: { mode: Mode }) {
  const brushes = useMaterials("brush", mode);
  const fonts = useMaterials("font", mode);
  const images = useMaterials("image", mode);
  const pieces = useMaterials("piece", mode);
  const importKey = shortcutLabel(useShortcutKeys().import);
  const importHint = `Importar${importKey && ` (${importKey})`}`;
  const [scope, setScope] = useState<"mode" | "all">("mode");
  const [busy, run] = useBusy();
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  /** Fuentes instaladas; null = sin buscar todavía */
  const [installed, setInstalled] = useState<string[] | null>(null);
  const [search, setSearch] = useState("");

  const base = (name: string) => ({
    id: crypto.randomUUID(),
    name,
    mode: scope === "all" ? ("all" as const) : mode,
    createdAt: Date.now(),
  });

  /** Sube cada archivo por su cuenta: uno malo no estropea los demás */
  const upload = async (files: File[], read: (file: File) => Promise<Material[]>) => {
    setStatus({ text: "Leyendo…" });
    let added = 0;
    const errors: string[] = [];
    for (const file of files) {
      try {
        const found = await read(file);
        if (found.length === 0) errors.push(`«${file.name}» no trae ninguna imagen de pincel.`);
        for (const material of found) {
          await addMaterial(material);
          added++;
        }
      } catch (error) {
        errors.push(
          error instanceof DOMException && error.name === "QuotaExceededError"
            ? "No queda sitio para guardar más material."
            : unreadable(file),
        );
      }
    }
    const done = added > 0 ? `${added === 1 ? "Añadido 1" : `Añadidos ${added}`}. ` : "";
    setStatus({ text: done + errors.join(" "), error: errors.length > 0 });
  };

  const addInstalled = async (family: string) => {
    const name = family.trim();
    if (!name) return;
    if (hasInstalledFont(name)) return setStatus({ text: `«${name}» ya estaba añadida.` });
    if (/["'\\<>;{}]/.test(name) || !isInstalled(name)) {
      return setStatus({ text: `«${name}» no está instalada en este equipo.`, error: true });
    }
    try {
      await addMaterial({ ...base(name), kind: "font", family: name, file: null });
      setSearch("");
      setStatus({ text: `Añadida «${name}».` });
    } catch {
      setStatus({ text: "No se pudo guardar la fuente.", error: true });
    }
  };

  const searchInstalled = async () => {
    const found = await listInstalledFonts().catch(() => []);
    setInstalled(found);
    if (found.length === 0) {
      setStatus({ text: "El navegador no dejó ver las fuentes. Escribe su nombre.", error: true });
    }
  };
  const matches = installed?.filter((f) => f.toLowerCase().includes(search.trim().toLowerCase())) ?? [];

  const failed = () => setStatus({ text: "No se pudo guardar el cambio.", error: true });
  const cardProps = (m: Material) => ({
    material: m,
    mode,
    onRename: (name: string) => void changeMaterial(m.id, { name }).catch(failed),
    onMove: (to: Mode | "all") => void changeMaterial(m.id, { mode: to }).catch(failed),
    onRemove: () => void removeMaterial(m.id).catch(failed),
  });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Field label="Lo que subas será para" group>
          <Segmented
            value={scope}
            options={[
              { value: "mode", label: `Solo ${MODE_LABELS[mode]}` },
              { value: "all", label: "Todos" },
            ]}
            onChange={setScope}
          />
        </Field>
        <p className="text-xs text-muted max-w-2xl">
          Los materiales se quedan en este equipo: todavía no viajan con el dibujo. Si lo abres en otro sitio
          sin ellos, esos trazos salen lisos y los textos con otra letra.
        </p>
      </div>
      {status && (
        <p
          role={status.error ? "alert" : "status"}
          // Siempre a la vista, aunque el botón pulsado esté más abajo
          className={`sticky top-0 z-1 py-2 bg-bg text-sm ${status.error ? "text-error" : "text-ice"}`}
        >
          {status.text}
        </p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className={title}>Pinceles</h2>
        <InputFile
          key={`b${brushes.length}`}
          busy={busy}
          label="Subir pinceles"
          accept=".abr,.psd,.psb,.ai,image/*"
          multiple
          onFiles={(files) =>
            void run(() => upload(files, async (file) =>
              (await readBrushFile(file)).map(({ name, ...brush }) => ({ ...base(name), kind: "brush", ...brush })),
            ))
          }
        />
        <p className="text-xs text-muted max-w-2xl">
          <strong>Photoshop:</strong> sube el .abr. De cada pincel se coge la punta y la separación; la
          dispersión, la textura y el resto de sus efectos no.
          <br />
          <strong>Illustrator:</strong> los .ai no se pueden leer. Guarda el pincel como SVG o PNG.
          <br />
          <strong>ibisPaint:</strong> solo los comparte con un QR para su app. Sube la imagen de la punta.
        </p>
        <ul className={grid}>
          {brushes.map((m) => (
            <Card key={m.id} {...cardProps(m)}>
              <img src={materialUrl(m)} alt="" loading="lazy" className="w-full h-20 object-contain bg-muted p-2" />
            </Card>
          ))}
        </ul>
      </section>

      {/* En Pixel Art no hay texto */}
      {mode !== "pixel-art" && (
        <section className="flex flex-col gap-3">
          <h2 className={title}>Fuentes</h2>
          <div className="flex flex-wrap items-center gap-3">
            <InputFile
              key={`f${fonts.length}`}
              busy={busy}
              label="Subir fuentes"
              accept=".ttf,.otf,.woff,.woff2"
              multiple
              onFiles={(files) =>
                void run(() => upload(files, async (file) => [
                  { ...base(baseName(file)), kind: "font", family: freeFamily(baseName(file)), file },
                ]))
              }
            />
            {canListFonts() && !installed?.length && (
              <IconButton icon="folder-open" busy={busy} onClick={() => void run(searchInstalled)}>
                Ver las de este equipo
              </IconButton>
            )}
          </div>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => addInstalled(search));
            }}
          >
            <Field label="Usar una instalada en este equipo">
              <input
                type="text"
                value={search}
                placeholder="Arial"
                onChange={(e) => setSearch(e.target.value)}
                className={`${inputClass} w-64`}
              />
            </Field>
            <button type="submit" aria-busy={busy} className="dialog-box [--px-corner:3px] [--px-border:2px] px-3.5 py-2 text-sm cursor-pointer">
              Añadir
            </button>
          </form>
          {matches.length > 0 && (
            <ul className="flex flex-col max-w-md max-h-60 overflow-y-auto border-2 border-deep">
              {matches.map((family) => (
                <li key={family}>
                  <button
                    type="button"
                    aria-busy={busy}
                    onClick={() => void run(() => addInstalled(family))}
                    className="w-full px-3 py-1.5 text-left cursor-pointer outline-none hover:bg-navy focus-visible:bg-navy"
                    style={{ fontFamily: `"${family}", monospace` }}
                  >
                    {family}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ul className={grid}>
            {fonts.map((m) => (
              <Card key={m.id} {...cardProps(m)}>
                <span
                  className="w-full h-20 flex items-center justify-center text-3xl bg-night"
                  style={{ fontFamily: `"${m.family}", monospace` }}
                >
                  Aa ñ
                </span>
              </Card>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className={title}>Imágenes</h2>
        <InputFile
          key={`i${images.length}`}
          busy={busy}
          label="Subir imágenes"
          accept="image/*,.psd,.psb"
          multiple
          icon="image-plus"
          onFiles={(files) =>
            void run(() => upload(files, async (file) => [
              { ...base(baseName(file)), kind: "image", image: await readImageFile(file) },
            ]))
          }
        />
        <p className="text-xs text-muted">Para usarlas en un dibujo: {importHint}.</p>
        <ul className={grid}>
          {images.map((m) => (
            <Card key={m.id} {...cardProps(m)}>
              <img src={materialUrl(m)} alt="" loading="lazy" className="w-full h-20 object-contain bg-night p-1" />
            </Card>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={title}>Piezas</h2>
        <p className="text-xs text-muted max-w-2xl">
          Lo que guardas de un dibujo para ponerlo en otros: elígelo con Seleccionar y pulsa «Guardar en Mis
          piezas». Se ponen desde «Mis piezas», arriba en el dibujo, y una IA conectada también las usa.
        </p>
        <ul className={grid}>
          {pieces.map((m) => (
            <Card key={m.id} {...cardProps(m)}>
              <PiecePreview piece={m} className="w-full h-20 p-1" />
            </Card>
          ))}
        </ul>
      </section>
    </div>
  );
}

const KIND_LABELS: Record<MaterialKind, string> = { brush: "pincel", font: "fuente", image: "imagen", piece: "pieza" };

function Card({
  material,
  mode,
  children,
  onRename,
  onMove,
  onRemove,
}: {
  material: Material;
  mode: Mode;
  children: ReactNode;
  onRename: (name: string) => void;
  onMove: (to: Mode | "all") => void;
  onRemove: () => void;
}) {
  const forAll = material.mode === "all";
  return (
    <li className="min-w-0 flex flex-col border-2 border-deep">
      {children}
      <div className="flex items-center gap-1 p-1">
        <div className="min-w-0 flex-1">
          <EditableText
            label={`Nombre: ${material.name}`}
            value={material.name}
            className="w-full text-sm truncate"
            onCommit={onRename}
          />
          <span className="block px-0.5 text-xs text-muted truncate">
            {material.kind === "piece" && mode !== "pixel-art"
              ? "Canvas y Vectorial"
              : forAll && material.kind !== "piece" ? "Todos" : MODE_LABELS[mode]}
          </span>
        </div>
        <PopoverMenu
          label={`Opciones: ${material.name}`}
          button="⋯"
          className="px-1 text-xl leading-none text-muted hover:text-fg"
        >
          {material.kind !== "piece" && (
            <MenuItem onClick={() => onMove(forAll ? mode : "all")}>
              {forAll ? `Solo en ${MODE_LABELS[mode]}` : "Usar en todos"}
            </MenuItem>
          )}
          <MenuItem confirm="¿Seguro? No se puede deshacer" onClick={onRemove}>
            {`Eliminar ${KIND_LABELS[material.kind]}`}
          </MenuItem>
        </PopoverMenu>
      </div>
    </li>
  );
}
