// Un botón por forma, con un dibujo de cómo quedaría y su nombre.
import { boundsOf } from "@dottosora/core";
import type { FormSuggestion } from "@dottosora/tools";
import { formOutline } from "@dottosora/vector";
import { FORM_LABELS } from "@/drawing/form-labels";
import { Action, ActionRow } from "./action";

type Form = FormSuggestion["forms"][number];

function FormIcon({ geometry }: Pick<Form, "geometry">) {
  const points = formOutline(geometry, 4);
  const box = boundsOf(points)!;
  const side = Math.max(box.width, box.height, 1);
  const scale = 14 / side;
  const at = points.map(
    (p) =>
      `${(8 + (p.x - box.x - box.width / 2) * scale).toFixed(1)},${(8 + (p.y - box.y - box.height / 2) * scale).toFixed(1)}`,
  );
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0">
      <polyline points={at.join(" ")} fill="none" stroke="currentColor" strokeLinejoin="round" />
    </svg>
  );
}

export default function FormOptions({
  forms,
  chosen,
  onChoose,
}: {
  forms: Form[];
  chosen?: Form["kind"] | null;
  onChoose: (kind: Form["kind"]) => void;
}) {
  return (
    <ActionRow>
      {forms.map(({ kind, geometry }) => (
        <Action key={kind} active={chosen === kind} onClick={() => onChoose(kind)}>
          <span className="flex items-center gap-1.5">
            <FormIcon geometry={geometry} />
            {FORM_LABELS[kind]}
          </span>
        </Action>
      ))}
    </ActionRow>
  );
}
