// Lo elegido con Seleccionar o Lazo: posición, tamaño, giro, vista, orden y aspecto.
import { useSyncExternalStore, type ReactNode } from "react";
import type { Align, Editor, Objects, Order } from "@dottosora/tools";
import { SETTING_CONTROLS } from "@/drawing/setting-controls";
import DraftNumber from "../inputs/draft-number";
import { Field } from "../forms/fields";
import SettingField from "./setting-field";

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
}: {
  editor: Editor;
  objects: Objects;
  /** Ajuste "Al escalar" de la herramienta: vale también para ancho y alto */
  keepRatio: boolean;
}) {
  const { elements, bounds, locked, hidden, keys, style } = useSyncExternalStore(
    editor.subscribe,
    objects.state,
  );

  const showAll = hidden > 0 && (
    <Action onClick={objects.showAll}>Mostrar lo oculto ({hidden})</Action>
  );
  if (!bounds || !style) {
    return (
      <>
        <p className="text-sm text-muted">
          Elige algo del dibujo para ver sus opciones. Con Shift añades más.
        </p>
        {showAll}
      </>
    );
  }

  const visibleKeys = keys.filter((key) => key !== "fillColor" || style.shapeMode === "both");

  return (
    <>
      <p className="text-sm text-muted">
        {elements.length === 1 ? "1 elemento" : `${elements.length} elementos`}
        {locked && " · bloqueado"}
      </p>
      <Row>
        <Action onClick={() => objects.setLocked(!locked)} active={locked}>
          {locked ? "Desbloquear" : "Bloquear"}
        </Action>
        <Action onClick={objects.hide}>Ocultar</Action>
        <Action onClick={objects.duplicate}>Duplicar</Action>
        <Action onClick={objects.remove} disabled={locked}>Eliminar</Action>
      </Row>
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
          <Row>
            <Action onClick={() => objects.rotate(-90)}>−90°</Action>
            <Action onClick={() => objects.rotate(-15)}>−15°</Action>
            <Action onClick={() => objects.rotate(15)}>+15°</Action>
            <Action onClick={() => objects.rotate(90)}>+90°</Action>
            <Action onClick={() => objects.flip("x")}>Voltear ↔</Action>
            <Action onClick={() => objects.flip("y")}>Voltear ↕</Action>
          </Row>
        </Field>

        <SettingField
          control={SETTING_CONTROLS.opacity}
          value={style.opacity}
          onChange={(value) => objects.setStyle({ opacity: Number(value) })}
        />
        <SettingField
          control={{ label: "Color", type: "color" }}
          value={style.color}
          onChange={(value) => objects.setStyle({ color: String(value) })}
        />
        {visibleKeys.map((key) => (
          <SettingField
            key={key}
            control={SETTING_CONTROLS[key]}
            value={style[key]}
            onChange={(value) => objects.setStyle({ [key]: value })}
          />
        ))}

        <Field label="Orden" group>
          <Row>
            {ORDER.map(({ to, label }) => (
              <Action key={to} onClick={() => objects.order(to)}>{label}</Action>
            ))}
          </Row>
        </Field>
        {objects.canAlign() && (
          <Field label={elements.length > 1 ? "Alinear entre ellos" : "Alinear con la hoja"} group>
            <Row>
              {ALIGN.map(({ to, label }) => (
                <Action key={to} onClick={() => objects.align(to)}>{label}</Action>
              ))}
            </Row>
          </Field>
        )}
      </fieldset>
    </>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap gap-2">{children}</div>
);

function Action({
  children,
  active = false,
  disabled,
  onClick,
}: {
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`dialog-box [--px-corner:3px] [--px-border:2px] clic-btn px-2.5 py-1.5 text-xs cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${active ? "text-ice [--dialog-bg:var(--color-deep)]" : ""}`}
    >
      {children}
    </button>
  );
}
