// Panel de capas, abajo a la derecha. Arriba, los ajustes de la activa; debajo, la
// lista: la primera es la que tapa a las demás, y al final está el fondo.
import {
  useEffect, useRef, useState, useSyncExternalStore,
  type KeyboardEvent, type PointerEvent,
} from "react";
import { dragHandleClass, dragPanel, resetPanel } from "@utils/drag-panel";
import { onImageLoad, type BlendMode, type Editor, type LayerInfo, type Layers } from "@dottosora/tools";
import { Field } from "../forms/fields";
import EditableText from "../inputs/editable-text";
import ResizeEdges from "../ui/resize-edges";
import UseSvg from "../ui/use-svg";
import type { PanelSizeControls } from "@utils/use-panel-size";

const BLENDS: Record<BlendMode, string> = {
  "source-over": "Normal",
  multiply: "Multiplicar",
  darken: "Oscurecer",
  "color-burn": "Subexponer",
  screen: "Pantalla",
  lighten: "Aclarar",
  "color-dodge": "Sobreexponer",
  lighter: "Añadir luz",
  overlay: "Superponer",
  "soft-light": "Luz suave",
  "hard-light": "Luz fuerte",
  difference: "Diferencia",
};

/** Tamaño al que se pintan las miniaturas: el doble del que ocupan */
const THUMB = { width: 96, height: 72 };

export default function LayersPanel({
  editor,
  layers,
  panelSize,
  onClose,
}: {
  editor: Editor;
  layers: Layers;
  panelSize: PanelSizeControls;
  onClose: () => void;
}) {
  const state = useSyncExternalStore(editor.subscribe, layers.state);
  const listRef = useRef<HTMLUListElement>(null);
  /** La que se arrastra y el hueco donde caería (0 = arriba del todo) */
  const [drag, setDrag] = useState<{ id: string; gap: number } | null>(null);

  const shown = state.layers.toReversed(); // en la lista, la de arriba va primero
  const active = state.layers.find((l) => l.id === state.activeId)!;
  const isBottom = state.layers[0] === active;

  const gapAt = (y: number) =>
    [...listRef.current!.children].filter((row) => {
      const { top, height } = row.getBoundingClientRect();
      return y > top + height / 2;
    }).length;

  const drop = () => {
    setDrag(null);
    if (!drag) return;
    const from = shown.findIndex((l) => l.id === drag.id);
    const to = drag.gap > from ? drag.gap - 1 : drag.gap; // al quitarla, las de debajo suben
    layers.move(drag.id, shown.length - 1 - to);
  };

  return (
    <aside
      aria-label="Capas"
      className="fixed right-2 top-[calc(4rem+var(--ruler))] bottom-18 z-10 flex flex-col justify-end pointer-events-none"
      style={{ width: panelSize.size.width }}
    >
      {/* Apagado como las barras, para no tapar el dibujo. Se enciende al usarlo,
          también al escribir un nombre o con el teclado */}
      <div
        className="relative flex flex-col max-h-full pointer-events-auto text-fg opacity-40 hover:opacity-100 has-focus-visible:opacity-100"
        style={{ height: panelSize.size.height ?? undefined }}
      >
        <div className="dialog-box flex flex-col gap-3 p-3 min-h-0 flex-auto">
          <div
            title="Arrastra para mover · doble clic: a su sitio"
            onPointerDown={(e) => dragPanel(e, "aside")}
            onDoubleClick={(e) => resetPanel(e.currentTarget.closest("aside"))}
            className={`flex items-center justify-between gap-2 -m-3 p-3 ${dragHandleClass}`}
          >
            <h2 className="font-silk text-sm">Capas</h2>
            <button
              type="button"
              title="Cerrar (Shift+C)"
              aria-label="Cerrar las capas"
              onClick={onClose}
              className="cursor-pointer px-2 text-muted hover:text-fg"
            >
              ✕
            </button>
          </div>

          {/* Muy bajo, se desplaza todo esto; con sitio de sobra, solo la lista */}
          <div className="flex flex-col gap-3 min-h-0 flex-auto overflow-y-auto -m-1 p-1">
            <div className="flex justify-between shrink-0">
              <LayerButton icon="plus" title="Capa nueva" onClick={() => layers.add()} />
              <LayerButton
                icon="copy"
                title="Duplicar capa"
                onClick={() => layers.duplicate(active.id)}
              />
              <LayerButton
                icon="arrow-down-to-line"
                title="Unir con la de debajo"
                disabled={!layers.canMerge(active.id)}
                onClick={() => layers.mergeDown(active.id)}
              />
              <LayerButton
                icon="scissors"
                title="Vaciar capa"
                disabled={active.locked}
                onClick={() => layers.clear(active.id)}
              />
              <LayerButton
                icon="trash-2"
                title="Eliminar capa"
                disabled={shown.length < 2}
                onClick={() => layers.remove(active.id)}
              />
            </div>

            <Field label={`Opacidad: ${Math.round(active.opacity * 100)}%`}>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={active.opacity}
                onChange={(e) => layers.change(active.id, { opacity: e.target.valueAsNumber })}
                className="i-range w-full"
              />
            </Field>
            <Field label="Mezcla con lo de debajo">
              <select
                value={active.blend}
                onChange={(e) => {
                  layers.change(active.id, { blend: e.target.value as BlendMode });
                  e.target.blur(); // con el foco aquí no valdrían los atajos
                }}
                className="px-select w-full"
              >
                {Object.entries(BLENDS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </Field>
            <label
              className={`flex items-center gap-2 text-xs ${isBottom ? "opacity-40" : "cursor-pointer"}`}
              title="Solo se ve donde hay algo pintado en la capa de debajo"
            >
              <input
                type="checkbox"
                checked={active.clip}
                disabled={isBottom}
                onChange={(e) => layers.change(active.id, { clip: e.target.checked })}
                className="accent-glow"
              />
              Recortar a la de debajo
            </label>

            <ul ref={listRef} className="flex flex-col flex-auto overflow-y-auto min-h-22 border-y-2 border-deep">
              {shown.map((layer, i) => (
                <LayerRow
                  key={layer.id}
                  layer={layer}
                  layers={layers}
                  background={state.background}
                  active={layer === active}
                  dragged={drag?.id === layer.id}
                  lineAbove={drag?.gap === i}
                  lineBelow={i === shown.length - 1 && drag?.gap === shown.length}
                  gripProps={{
                    onPointerDown: (e: PointerEvent) => {
                      if (e.button !== 0) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDrag({ id: layer.id, gap: i });
                    },
                    onPointerMove: (e: PointerEvent) => {
                      if (drag) setDrag({ ...drag, gap: gapAt(e.clientY) });
                    },
                    onPointerUp: drop,
                    onPointerCancel: () => setDrag(null),
                    onKeyDown: (e: KeyboardEvent) => {
                      const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
                      if (!by) return;
                      e.preventDefault();
                      e.stopPropagation(); // que no mueva también lo seleccionado
                      layers.move(layer.id, shown.length - 1 - i + by);
                    },
                  }}
                />
              ))}
            </ul>

            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              {state.background === "transparent" ? "Fondo (transparente)" : "Fondo"}
              <input
                type="color"
                aria-label="Color del fondo"
                value={state.background === "transparent" ? "#000000" : state.background}
                onChange={(e) => layers.setBackground(e.target.value)}
                className="px-color h-8! w-16!"
              />
            </label>
          </div>
        </div>
        <ResizeEdges {...panelSize} />
      </div>
    </aside>
  );
}

function LayerRow({
  layer,
  layers,
  background,
  active,
  dragged,
  lineAbove,
  lineBelow,
  gripProps,
}: {
  layer: LayerInfo;
  layers: Layers;
  /** El del dibujo: un trazo se ve en la miniatura igual que en el lienzo */
  background: string;
  active: boolean;
  dragged: boolean;
  /** Raya donde caería la que se arrastra */
  lineAbove: boolean;
  lineBelow: boolean;
  gripProps: React.ComponentProps<"button">;
}) {
  const [renaming, setRenaming] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Cada cambio crea otro objeto layer: solo se repinta la que cambió
  useEffect(() => {
    const paint = () => {
      if (canvasRef.current) layers.drawThumb(canvasRef.current, layer.id);
    };
    paint();
    return onImageLoad(paint);
  }, [layer, layers]);

  const details = [
    layer.opacity < 1 && `${Math.round(layer.opacity * 100)}%`,
    layer.blend !== "source-over" && BLENDS[layer.blend],
  ].filter(Boolean);
  const line = lineAbove
    ? "shadow-[inset_0_3px_var(--color-glow)]"
    : lineBelow ? "shadow-[inset_0_-3px_var(--color-glow)]" : "";

  return (
    <li
      className={`flex items-center gap-1 p-1 shrink-0 ${active ? "bg-deep" : "hover:bg-navy"} ${dragged ? "opacity-50" : ""} ${line} ${layer.clip ? "pl-4" : ""}`}
    >
      <LayerButton
        icon={layer.visible ? "eye" : "eye-off"}
        title={layer.visible ? "Ocultar" : "Mostrar"}
        dim={!layer.visible}
        onClick={() => layers.change(layer.id, { visible: !layer.visible })}
      />
      <button
        type="button"
        aria-pressed={active}
        title="Doble clic para cambiar el nombre"
        onClick={() => layers.select(layer.id)}
        onDoubleClick={() => setRenaming(true)}
        className="flex items-center gap-2 flex-1 min-w-0 text-left text-xs cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-glow"
      >
        <canvas
          ref={canvasRef}
          {...THUMB}
          aria-hidden="true"
          style={{ backgroundColor: background }}
          className={`w-10 h-7.5 shrink-0 border ${layer.clip ? "border-glow" : "border-ocean"} ${layer.visible ? "" : "opacity-40"}`}
        />
        {!renaming && (
          <span className="flex flex-col min-w-0">
            <span className="truncate">{layer.name}</span>
            {details.length > 0 && (
              <span className="truncate text-[0.65rem] text-muted">{details.join(" · ")}</span>
            )}
          </span>
        )}
      </button>
      {renaming && (
        <EditableText
          label="Nombre de la capa"
          value={layer.name}
          autoFocus
          onCommit={(name) => layers.change(layer.id, { name })}
          onDone={() => setRenaming(false)}
          className="flex-1 min-w-0 text-xs px-1"
        />
      )}
      <LayerButton
        icon={layer.locked ? "lock" : "lock-open"}
        title={layer.locked ? "Desbloquear" : "Bloquear"}
        dim={!layer.locked}
        onClick={() => layers.change(layer.id, { locked: !layer.locked })}
      />
      <button
        type="button"
        title="Arrastra para ordenar (o flechas ↑ ↓)"
        aria-label={`Mover ${layer.name}`}
        {...gripProps}
        className="shrink-0 cursor-grab touch-none text-muted hover:text-fg outline-none focus-visible:outline-2 focus-visible:outline-glow"
      >
        <UseSvg icon="grip-vertical" titleSvg="" pathSpray="/svg/layers-and-objects.svg" className="size-4 pointer-events-none" />
      </button>
    </li>
  );
}

function LayerButton({
  icon,
  title,
  dim = false,
  disabled,
  onClick,
}: {
  icon: string;
  title: string;
  /** Apagado, para que destaquen los otros */
  dim?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`shrink-0 p-1 cursor-pointer outline-none hover:text-ice focus-visible:outline-2 focus-visible:outline-glow disabled:cursor-not-allowed disabled:opacity-30 ${dim ? "text-muted opacity-60" : ""}`}
    >
      <UseSvg icon={icon} titleSvg="" pathSpray="/svg/layers-and-objects.svg" className="size-4 pointer-events-none" />
    </button>
  );
}
