// Exportar el dibujo: imagen .png (tamaño y fondo), .svg en Vectorial y .json.
import { useState } from "react";
import { Field, Segmented } from "../forms/fields";
import { IconButton } from "../ui/icon-button";
import { SectionPanel } from "../ui/section-panel";
import { exportImage, exportSvg, fileName } from "@/project/export-image";
import type { Project } from "@/project/types";
import { downloadFile } from "@/utils/file";

// Pixel Art a su tamaño real saldría a 32 × 32: se ofrece mucho más grande
const SCALES = { "pixel-art": [1, 4, 8, 16, 32], canvas: [1, 2, 4], vectorial: [1, 2, 4] };

export default function ExportSection({
  project,
  onError,
}: {
  project: Project;
  onError: (message: string) => void;
}) {
  const [scale, setScale] = useState(project.mode === "pixel-art" ? 8 : 1);
  const [background, setBackground] = useState<"sheet" | "none">("sheet");
  const transparent = background === "none";

  const downloadImage = async () => {
    try {
      const image = await exportImage(project, { scale, transparent });
      await downloadFile(image, `${fileName(project)}.png`, "image/png");
    } catch {
      onError("No se pudo exportar la imagen. Prueba con un tamaño menor.");
    }
  };

  return (
    <SectionPanel title="Exportar">
      <Field label="Tamaño del .png" group>
        <Segmented
          value={String(scale)}
          options={SCALES[project.mode].map((n) => ({ value: String(n), label: `×${n}` }))}
          onChange={(n) => setScale(Number(n))}
        />
      </Field>
      {project.sheet.color !== "transparent" && (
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
      <div className="flex flex-wrap gap-3">
        <IconButton icon="download" onClick={() => void downloadImage()}>
          Imagen .png
        </IconButton>
        {project.mode === "vectorial" && (
          <IconButton
            icon="download"
            onClick={() =>
              void downloadFile(
                exportSvg(project, { transparent }),
                `${fileName(project)}.svg`,
                "image/svg+xml",
              )
            }
          >
            Vectorial .svg
          </IconButton>
        )}
        <IconButton
          icon="download"
          onClick={() =>
            void downloadFile(
              JSON.stringify(project, null, 2),
              `${fileName(project)}.json`,
              "application/json",
            )
          }
        >
          Proyecto .json
        </IconButton>
      </div>
    </SectionPanel>
  );
}
