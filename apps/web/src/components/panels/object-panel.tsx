// Lo elegido con Seleccionar o Lazo: posición, tamaño, giro, vista, orden y aspecto.
import { useState, useSyncExternalStore } from "react";
import { isSettingUsed, type Align, type Editor, type Objects, type Order, type StrokeElement, type ToolSettings } from "@dottosora/tools";
import { useProject } from "@/context/project-context";
import { SETTING_CONTROLS, settingChange } from "@/drawing/setting-controls";
import { canReadHandwriting, readHandwriting } from "@/drawing/handwriting";
import { useMaterials } from "@/materials/library";
import { shortcutLabel, useShortcutKeys } from "@/settings/shortcuts";
import { useBusy } from "@utils/use-busy";
import DraftNumber from "../inputs/draft-number";
import { Field } from "../forms/fields";
import FormOptions from "../ui/form-options";
import { Action, ActionRow } from "../ui/action";
import SettingField from "./setting-field";
import TextParts from "./text-parts";

const ALIGN: { to: Align; label: string }[] = [
  { to: "left", label: "Izquierda" },
  { to: "center", label: "Centro" },
  { to: "right", label: "Derecha" },
  { to: "top", label: "Arriba" },
  { to: "middle", label: "Medio" },
  { to: "bottom", label: "Abajo" },
];
const ORDER: { to: Order; label: string }[] = [
  { to: "front", label: "Al frente" },
  { to: "forward", label: "Subir" },
  { to: "backward", label: "Bajar" },
  { to: "back", label: "Al fondo" },
];

export default function ObjectPanel({
  editor,
  objects,
  keepRatio,
  textLook,
  onCopy,
  onPaste,
  pasting,
  onCrop,
}: {
  editor: Editor;
  objects: Objects;
  /** Ajuste "Al escalar" de la herramienta: vale también para ancho y alto */
  keepRatio: boolean;
  /** Cómo quedan los trazos al pasarlos a texto */
  textLook: Pick<ToolSettings, "font" | "bold" | "italic">;
  onCopy: () => void;
  onPaste: () => void;
  pasting: boolean;
  /** Marcar sobre el dibujo qué parte de la imagen se queda */
  onCrop: () => void;
}) {
  const { elements, bounds, locked, hidden, units, grouped, convertible, forms, keys, style } = useSyncExternalStore(
    editor.subscribe,
    objects.state,
  );
  const shortcuts = useShortcutKeys();
  const [busy, run] = useBusy();
  const [unread, setUnread] = useState(false);
  const { project } = useProject();
  const brushes = useMaterials("brush", project?.mode);

  const showAll = hidden > 0 && (
    <Action onClick={objects.showAll}>Mostrar lo oculto ({hidden})</Action>
  );
  if (!bounds || !style) {
    return (
      <>
        <p className="text-sm text-muted">
          Elige algo del dibujo para ver sus opciones. Con Shift añades más.
        </p>
        <ActionRow>
          <Action title={shortcutLabel(shortcuts.selectAll)} onClick={objects.selectAll}>Elegir todo</Action>
          <Action title="Ctrl+V" busy={pasting} onClick={onPaste}>Pegar</Action>
        </ActionRow>
        {showAll}
      </>
    );
  }

  const strokes = elements.filter((el): el is StrokeElement => el.type === "stroke" && !el.erase);
  const toText = async () => {
    setUnread(false);
    const [text] = await readHandwriting(strokes).catch(() => []);
    setUnread(!text);
    if (text) objects.writingToText(strokes, text, textLook);
  };

  const [only] = elements.length === 1 ? elements : [];

  const visibleKeys = keys.filter((key) => isSettingUsed(key, style));

  return (
    <>
      <p className="text-sm text-muted">
        {elements.length === 1 ? "1 elemento" : `${elements.length} elementos`}
        {locked && " · bloqueado"}
      </p>
      <ActionRow>
        <Action onClick={() => objects.setLocked(!locked)} active={locked}>
          {locked ? "Desbloquear" : "Bloquear"}
        </Action>
        <Action onClick={objects.hide}>Ocultar</Action>
        <Action title={shortcutLabel(shortcuts.copy)} onClick={onCopy}>Copiar</Action>
        <Action title="Ctrl+V" busy={pasting} onClick={onPaste}>Pegar</Action>
        <Action title={shortcutLabel(shortcuts.duplicate)} onClick={objects.duplicate}>Duplicar</Action>
        <Action title="Supr" onClick={objects.remove} disabled={locked}>Eliminar</Action>
        {units > 1 && <Action title={shortcutLabel(shortcuts.group)} onClick={objects.group}>Agrupar</Action>}
        {grouped && <Action title={shortcutLabel(shortcuts.ungroup)} onClick={objects.ungroup}>Desagrupar</Action>}
        {convertible && !locked && (
          <Action title="Para mover sus puntos con Editar nodos" onClick={objects.convertToCurve}>
            Convertir en curva
          </Action>
        )}
      </ActionRow>
      {showAll}

      {/* Bloqueado: se ve cómo es, pero no se puede cambiar */}
      <fieldset disabled={locked} className="flex flex-col gap-3 min-w-0 disabled:opacity-50">
        <Field label="Posición y tamaño" group>
          <div className="grid grid-cols-2 gap-2">
            <DraftNumber label="X" value={bounds.x} onCommit={(v) => objects.moveTo("x", v)} />
            <DraftNumber label="Y" value={bounds.y} onCommit={(v) => objects.moveTo("y", v)} />
            <DraftNumber
              label="Ancho"
              value={bounds.width}
              onCommit={(v) => objects.resize("width", v, keepRatio)}
            />
            <DraftNumber
              label="Alto"
              value={bounds.height}
              onCommit={(v) => objects.resize("height", v, keepRatio)}
            />
          </div>
        </Field>

        <Field label="Girar y voltear" group>
          <ActionRow>
            <Action onClick={() => objects.rotate(-90)}>−90°</Action>
            <Action onClick={() => objects.rotate(-15)}>−15°</Action>
            <Action onClick={() => objects.rotate(15)}>+15°</Action>
            <Action onClick={() => objects.rotate(90)}>+90°</Action>
            <Action onClick={() => objects.flip("x")}>Voltear ↔</Action>
            <Action onClick={() => objects.flip("y")}>Voltear ↕</Action>
          </ActionRow>
        </Field>

        {forms.length > 0 && (
          <Field label="Cambiar por una forma" group>
            <FormOptions forms={forms} onChoose={objects.convertToForm} />
          </Field>
        )}

        {canReadHandwriting && strokes.length === elements.length && (
          <Field label="Escrito a mano" group>
            <ActionRow>
              <Action busy={busy} onClick={() => void run(toText)}>{busy ? "Leyendo…" : "Pasar a texto"}</Action>
            </ActionRow>
            {unread && <p role="status" className="text-sm text-muted">No se entiende qué pone.</p>}
          </Field>
        )}

        {only?.type === "image" && (
          <Field label="Recortar" group>
            <ActionRow>
              <Action onClick={onCrop}>Marcar lo que se queda</Action>
              {only.crop && <Action onClick={() => objects.crop(null)}>Quitar el recorte</Action>}
            </ActionRow>
          </Field>
        )}
        {only?.type === "text" && !only.latex && (
          <TextParts key={only.id} text={only} onChange={objects.setSpan} />
        )}

        <SettingField
          control={SETTING_CONTROLS.opacity}
          value={style.opacity}
          onChange={(value) => objects.setStyle({ opacity: Number(value) })}
        />
        {elements.some((el) => el.type !== "image") && (
          <SettingField
            control={{ label: "Color", type: "color" }}
            value={style.color}
            onChange={(value) => objects.setStyle({ color: String(value) })}
          />
        )}
        {visibleKeys.map((key) => (
          <SettingField
            key={key}
            control={SETTING_CONTROLS[key]}
            value={style[key]}
            onChange={(value) => objects.setStyle(settingChange(key, value, style, brushes))}
          />
        ))}

        <Field label="Orden" group>
          <ActionRow>
            {ORDER.map(({ to, label }) => (
              <Action key={to} onClick={() => objects.order(to)}>{label}</Action>
            ))}
          </ActionRow>
        </Field>
        {objects.canAlign() && (
          <Field label={units > 1 ? "Alinear entre ellos" : "Alinear con la hoja"} group>
            <ActionRow>
              {ALIGN.map(({ to, label }) => (
                <Action key={to} onClick={() => objects.align(to)}>{label}</Action>
              ))}
              {units > 2 && (
                <>
                  <Action onClick={() => objects.distribute("x")}>Repartir ↔</Action>
                  <Action onClick={() => objects.distribute("y")}>Repartir ↕</Action>
                </>
              )}
            </ActionRow>
          </Field>
        )}
      </fieldset>
    </>
  );
}
