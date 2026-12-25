// Elegir una punta propia. Las que hay se suben en Extras → Materiales.
import { useProject } from "@/context/project-context";
import { materialUrl, useMaterials } from "@/materials/library";

export default function TipPicker({
  value,
  none,
  onChange,
}: {
  /** Id de la elegida; "" = ninguna */
  value: string;
  /** Texto para no usar ninguna. Sin él hay que elegir una */
  none?: string;
  onChange: (id: string) => void;
}) {
  const { project } = useProject();
  const brushes = useMaterials("brush", project?.mode);

  if (brushes.length === 0) {
    return (
      <p className="text-sm text-muted">
        Aún no tienes. Súbelos desde la galería (Esc), en Extras → Materiales.
      </p>
    );
  }
  const box = (active: boolean) =>
    `size-14 p-1 border-2 cursor-pointer outline-none focus-visible:border-glow ${
      active ? "border-ice bg-ice" : "border-deep bg-muted hover:border-ocean"
    }`;
  return (
    <div className="flex flex-wrap gap-2 max-h-52 overflow-y-auto">
      {none && (
        <button
          type="button"
          aria-pressed={value === ""}
          onClick={() => onChange("")}
          className={`${box(value === "")} text-xs text-abyss`}
        >
          {none}
        </button>
      )}
      {brushes.map((b) => (
        <button
          key={b.id}
          type="button"
          title={b.name}
          aria-label={b.name}
          aria-pressed={value === b.id}
          onClick={() => onChange(b.id)}
          className={box(value === b.id)}
        >
          <img src={materialUrl(b)} alt="" loading="lazy" className="size-full object-contain" />
        </button>
      ))}
    </div>
  );
}
