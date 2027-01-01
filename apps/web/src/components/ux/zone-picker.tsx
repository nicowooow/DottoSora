// Marcar una zona sobre el dibujo: la que se exporta, o lo que se queda de una imagen. Tapa todo lo demás,
// pero deja acercar (rueda) y mover la vista (clic central).
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Point, Rect, Size } from "@dottosora/core";
import type { Editor } from "@dottosora/tools";
import { cursorCss } from "@/drawing/cursors";

/** Px de pantalla: menos es un clic sin querer */
const MIN_DRAG = 4;

export default function ZonePicker({
  editor,
  sheet,
  wholeCells,
  hint,
  onPick,
}: {
  editor: Editor;
  /** null = infinita */
  sheet: Size | null;
  /** Pixel Art: la zona va de celda en celda */
  wholeCells: boolean;
  /** Qué hay que marcar */
  hint: string;
  /** En px del dibujo */
  onPick: (zone: Rect) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  /** Esquinas, en px del dibujo; así la zona no se mueve al acercar */
  const [corners, setCorners] = useState<{ from: Point; to: Point } | null>(null);
  const panRef = useRef<Point | null>(null);
  // La vista vive en el editor: al cambiar, hay que volver a colocar la zona
  const [, setView] = useState(editor.view);

  useEffect(() => editor.subscribe(() => setView(editor.view())), [editor]);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // Aquí y no en onWheel: React lo registra como pasivo (ver drawing-surface)
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      editor.zoom(Math.exp(-e.deltaY * 0.0015), { x: e.clientX, y: e.clientY });
    };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, [editor]);

  const toDrawing = (e: PointerEvent): Point => {
    const { x, y, scale } = editor.view();
    return { x: (e.clientX - x) / scale, y: (e.clientY - y) / scale };
  };

  const zoneOf = (from: Point, to: Point): Rect | null => {
    let left = Math.min(from.x, to.x), top = Math.min(from.y, to.y);
    let right = Math.max(from.x, to.x), bottom = Math.max(from.y, to.y);
    // Enteros siempre: medio píxel saldría borroso
    const round = wholeCells ? [Math.floor, Math.ceil] : [Math.round, Math.round];
    [left, top] = [round[0](left), round[0](top)];
    [right, bottom] = [round[1](right), round[1](bottom)];
    if (sheet) {
      [left, top] = [Math.max(0, left), Math.max(0, top)];
      [right, bottom] = [Math.min(sheet.width, right), Math.min(sheet.height, bottom)];
    }
    return right > left && bottom > top
      ? { x: left, y: top, width: right - left, height: bottom - top }
      : null;
  };

  const zone = corners && zoneOf(corners.from, corners.to);
  const at = zone && editor.toScreen(zone);
  const { scale } = editor.view();

  return (
    <div
      ref={boxRef}
      className={`fixed inset-0 z-20 overflow-hidden touch-none ${zone ? "" : "bg-abyss/40"}`}
      style={{ cursor: cursorCss("crosshair") }}
      onMouseDown={(e) => {
        if (e.button === 1) e.preventDefault();
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button > 1) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        if (e.button === 1) {
          panRef.current = { x: e.clientX, y: e.clientY };
          return;
        }
        setCorners({ from: toDrawing(e), to: toDrawing(e) });
      }}
      onPointerMove={(e) => {
        if (panRef.current) {
          editor.pan(e.clientX - panRef.current.x, e.clientY - panRef.current.y);
          panRef.current = { x: e.clientX, y: e.clientY };
        } else if (corners) setCorners({ ...corners, to: toDrawing(e) });
      }}
      onPointerUp={(e) => {
        if (panRef.current) {
          panRef.current = null;
          return;
        }
        if (!corners) return;
        const to = toDrawing(e);
        const picked = zoneOf(corners.from, to);
        const dragged = Math.hypot(to.x - corners.from.x, to.y - corners.from.y) * scale;
        setCorners(null);
        if (picked && dragged >= MIN_DRAG) onPick(picked);
      }}
      onPointerCancel={() => {
        panRef.current = null;
        setCorners(null);
      }}
    >
      {zone && at && (
        // La sombra oscurece todo lo que se queda fuera
        <div
          className="absolute outline-1 outline-dashed outline-glow shadow-[0_0_0_200vmax_rgb(5_11_26/0.6)]"
          style={{ left: at.x, top: at.y, width: zone.width * scale, height: zone.height * scale }}
        />
      )}
      <p className="dialog-box [--px-corner:3px] [--px-border:2px] fixed! top-8 inset-x-0 mx-auto w-fit px-3 py-2 text-sm text-fg pointer-events-none">
        {zone ? `${zone.width} × ${zone.height}` : `${hint} · Esc: volver`}
      </p>
    </div>
  );
}
