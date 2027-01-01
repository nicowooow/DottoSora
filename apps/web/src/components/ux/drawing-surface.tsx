// El <canvas>: pasa el puntero y la rueda al editor y repinta cuando cambia.
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { onTipsChange } from "@dottosora/canvas";
import { canvasOptions } from "@dottosora/core";
import { onImageLoad, type Editor, type EditorPointer, type TextRequest } from "@dottosora/tools";
import { cursorCss } from "@/drawing/cursors";
import { createGuides } from "@/drawing/guides";
import { canvasBackground } from "@/project/sheet";
import type { Project } from "@/project/types";
import { graphicsFailed, usePainter } from "@/settings/graphics";

export default function DrawingSurface({
  project,
  editor,
  textRequest,
  onTextDone,
  onPress,
  onRelease,
  onGraphicsFail,
  grid,
  ruler,
}: {
  project: Project;
  editor: Editor;
  /** Texto que se está escribiendo (herramienta Texto) */
  textRequest: TextRequest | null;
  onTextDone: () => void;
  /** Antes de pasar la pulsación al editor. right = con el botón derecho */
  onPress: (e: EditorPointer, right: boolean) => void;
  /** Después de soltar */
  onRelease: () => void;
  /** Se cayó la gráfica y ahora pinta el procesador */
  onGraphicsFail: () => void;
  grid: boolean;
  ruler: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  // Última posición al mover la vista con el botón central (null = no se mueve)
  const panRef = useRef<{ x: number; y: number } | null>(null);
  const painter = usePainter();
  const [guides] = useState(() => createGuides(project));

  // Aparte: que cambie la función no debe volver a preparar el canvas
  const failRef = useRef(onGraphicsFail);
  useEffect(() => {
    failRef.current = onGraphicsFail;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", canvasOptions());
    if (!canvas || !ctx) return;

    let frame = 0;
    const paint = () => {
      frame = 0;
      const dpr = window.devicePixelRatio;
      // setTransform y no scale: scale se acumula en cada repintado
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      editor.paint(ctx);
      const size = { width: canvas.clientWidth, height: canvas.clientHeight };
      if (grid) guides.grid(ctx, editor.view(), size);
      if (ruler) guides.ruler(ctx, editor.view(), size);
      canvas.style.cursor = cursorCss(panRef.current ? "grabbing" : editor.cursor());
    };
    // Muchos cambios en el mismo fotograma = un solo repintado
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const resize = () => {
      const dpr = window.devicePixelRatio;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      editor.resize({ width: canvas.clientWidth, height: canvas.clientHeight });
    };
    // Rueda = zoom hacia el cursor. Aquí y no en onWheel: React lo registra
    // como pasivo y preventDefault (que no haga zoom la página) no funcionaría
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      textRef.current?.blur();
      editor.zoom(Math.exp(-e.deltaY * 0.0015), { x: e.offsetX, y: e.offsetY });
    };

    const lost = () => {
      if (graphicsFailed()) failRef.current();
    };

    const unsubscribe = editor.subscribe(schedule);
    const stopImages = onImageLoad(schedule);
    const stopTips = onTipsChange(schedule);
    // Una letra que aún no estaba cargada se pinta con otra: se repinta al llegar
    document.fonts.addEventListener("loadingdone", schedule);
    resize();
    window.addEventListener("resize", resize);
    canvas.addEventListener("wheel", wheel, { passive: false });
    canvas.addEventListener("contextlost", lost);
    return () => {
      unsubscribe();
      stopImages();
      stopTips();
      document.fonts.removeEventListener("loadingdone", schedule);
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("contextlost", lost);
    };
  }, [editor, guides, grid, ruler, painter]);

  const toPointer = (e: globalThis.PointerEvent | PointerEvent) => ({
    x: e.clientX, // el canvas ocupa toda la ventana: no hay que restar nada
    y: e.clientY,
    time: e.timeStamp,
    shift: e.shiftKey,
    // El ratón siempre dice 0.5: solo vale la de un lápiz
    ...(e.pointerType === "pen" && { pressure: e.pressure }),
  });

  const finishText = (value: string | null) => {
    if (!textRequest) return;
    onTextDone();
    textRequest.done(value);
  };
  const textAt = textRequest && editor.toScreen(textRequest.at);

  return (
    <>
      <canvas
        key={painter} // un canvas no puede cambiar de uno a otro: se crea de nuevo
        ref={canvasRef}
        id={`${project.mode}-canvas`}
        className="fixed inset-0 touch-none size-full"
        // Infinito: el fondo es el color de la hoja · Normal: el de alrededor.
        // Va como fondo CSS y no pintado: así la goma lo deja ver.
        style={{ backgroundColor: canvasBackground(project) }}
        // Botón central: sin esto el navegador activa su desplazamiento automático
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        // El botón derecho es el Lazo: sin el menú del navegador
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          // Botón central = Mano, con cualquier herramienta activa
          if (e.button === 1) {
            textRef.current?.blur();
            e.currentTarget.setPointerCapture(e.pointerId);
            panRef.current = { x: e.clientX, y: e.clientY };
            editor.pan(0, 0); // repinta para cambiar el cursor
            return;
          }
          if ((e.button !== 0 && e.button !== 2) || !e.isPrimary) return;
          // Con un texto abierto, el clic fuera solo lo termina
          if (textRequest) return textRef.current?.blur();
          e.currentTarget.setPointerCapture(e.pointerId); // seguir fuera del canvas
          const pointer = toPointer(e);
          onPress(pointer, e.button === 2);
          editor.down(pointer);
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary) return;
          if (panRef.current) {
            editor.pan(e.clientX - panRef.current.x, e.clientY - panRef.current.y);
            panRef.current = { x: e.clientX, y: e.clientY };
            return;
          }
          // El navegador junta varios movimientos en uno: con todos, el trazo es más fiel
          const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
          for (const event of events.length > 0 ? events : [e]) {
            editor.move(toPointer(event));
          }
        }}
        onPointerUp={(e) => {
          if (panRef.current) {
            panRef.current = null;
            editor.pan(0, 0);
          } else if (e.isPrimary) {
            editor.up(toPointer(e));
            onRelease();
          }
        }}
        onPointerLeave={() => editor.out()}
        onPointerCancel={() => {
          panRef.current = null;
          editor.cancel();
        }}
      />
      {textRequest && textAt && (
        <textarea
          ref={textRef}
          autoFocus
          aria-label="Texto"
          defaultValue={textRequest.value}
          rows={Math.max(1, textRequest.value.split("\n").length)}
          onBlur={(e) => finishText(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault(); // que no abra también el menú
              finishText(null);
            } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.currentTarget.blur();
            }
          }}
          className="fixed z-10 m-0 p-0 bg-transparent outline-1 outline-dashed outline-glow [field-sizing:content] min-w-[1ch] resize-none overflow-hidden"
          style={{
            left: textAt.x,
            top: textAt.y,
            color: textRequest.color,
            fontFamily: `"${textRequest.font}", monospace`,
            fontWeight: textRequest.bold ? "bold" : "normal",
            fontStyle: textRequest.italic ? "italic" : "normal",
            fontSize: textRequest.size * editor.view().scale,
            lineHeight: textRequest.lineHeight,
            textAlign: textRequest.align,
            // El código de una fórmula se ve seguido: donde salta lo dice el resultado
            ...(textRequest.maxWidth && !textRequest.latex
              ? { width: textRequest.maxWidth * editor.view().scale, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }
              : { whiteSpace: "pre" }),
          }}
        />
      )}
    </>
  );
}
