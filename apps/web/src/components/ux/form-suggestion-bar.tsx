// Barra sobre las herramientas: por qué formas se puede cambiar lo último que
// se dibujó a mano. Se va sola al seguir dibujando.
import type { FormSuggestion } from "@dottosora/tools";
import { Action } from "../ui/action";
import FormOptions from "../ui/form-options";

export default function FormSuggestionBar({
  suggestion: { forms, chosen, choose },
  onClose,
}: {
  suggestion: FormSuggestion;
  onClose: () => void;
}) {
  return (
    <section
      aria-label="Cambiar por una forma"
      className="dialog-box [--px-corner:3px] [--px-border:2px] fixed! bottom-20 inset-x-0 mx-auto w-fit z-10 max-w-[calc(100vw-1rem)] px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-sm text-fg"
    >
      <span className="text-muted">{chosen ? "¿Era otra?" : "¿Cambiar por…?"}</span>
      <FormOptions forms={forms} chosen={chosen} onChoose={choose} />
      {chosen && <Action onClick={() => choose(null)}>Como lo dibujé</Action>}
      <button
        type="button"
        title="Cerrar (Esc)"
        aria-label="Cerrar"
        onClick={onClose}
        className="cursor-pointer px-2 text-muted hover:text-fg"
      >
        ✕
      </button>
    </section>
  );
}
