import "@styles/dialog.css";
import { useId, useState, type ChangeEvent } from "react";
import UseSvg from "../ui/use-svg";

type InputFileProps = {
  /** Se llama con los archivos elegidos (array, aunque sea solo uno) */
  onFiles: (files: File[]) => void;
  /** Texto del botón mientras no hay nada elegido */
  label?: string;
  /** Qué archivos deja elegir. Ej: "image/*", ".png,.jpg", ".json" */
  accept?: string;
  /** Permitir elegir varios archivos a la vez */
  multiple?: boolean;
  /** Icono de /svg/files.svg: "folder-open", "image-plus", "file-plus"... */
  icon?: string;
  /** Clases de Tailwind del botón. Si la pasas, reemplaza a la de por defecto */
  className?: string;
  /** Trabajando: ver useBusy */
  busy?: boolean;
};

// Input de archivo con el mismo estilo pixelado que el Dialog.
// El <input type="file"> nativo no se puede estilizar bien, así que:
//   - el input se esconde con "sr-only" (invisible, pero sigue funcionando
//     con teclado y lectores de pantalla; con display:none no funcionaría)
//   - lo que se ve es su <label>: al pulsar un label se abre su input
export default function InputFile({
  onFiles,
  label = "Elegir archivo",
  accept,
  multiple = false,
  icon = "folder-open",
  className = "px-5 py-2.5 gap-3 text-ice",
  busy = false,
}: InputFileProps) {
  // id único para unir label ↔ input (por si hay varios InputFile en la página)
  const id = useId();
  const [names, setNames] = useState<string[]>([]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return; // canceló el selector
    setNames(files.map((file) => file.name));
    onFiles(files);
    // Vacía el input: si no, elegir otra vez el MISMO archivo no dispara onChange
    e.target.value = "";
  };

  return (
    <label
      htmlFor={id}
      aria-busy={busy}
      // dialog-box = borde pixelado (dialog.css)
      // parent-clic-btn = el icono hace el efecto de clic-btn al pasar el ratón
      // has-focus-visible: = se marca cuando llegas con Tab al input escondido
      className={`dialog-box parent-clic-btn flex items-center w-fit cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-glow ${className}`}
    >
      <UseSvg
        icon={icon}
        titleSvg={label}
        pathSpray="/svg/files.svg"
        className="size-6 clic-btn"
      />
      {/* Muestra el nombre del archivo elegido (o el texto del botón) */}
      <span className="max-w-48 truncate text-sm">
        {names.length > 0 ? names.join(", ") : label}
      </span>
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={busy}
        onChange={handleChange}
        className="sr-only"
      />
    </label>
  );
}
