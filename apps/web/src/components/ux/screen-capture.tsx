// Captura de pantalla (Ctrl+Shift+5), en cualquier parte de la app: congela lo que se
// ve y se copia una zona arrastrando, o todo con el botón.
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Point } from "@dottosora/core";
import { cursorCss } from "@/drawing/cursors";
import { forgetSystemCopy } from "@/drawing/clipboard";
import { useShortcutKeys } from "@/settings/shortcuts";
import { captureScreen, toPng } from "@utils/capture-screen";
import { isTyping, matchShortcut } from "@utils/select-shortcut";
import Dialog from "./dialog";

/** Px de pantalla: menos es un clic sin querer */
const MIN_DRAG = 4;
const NOTICE_MS = 2000;

type Shot = { blob: Blob; url: string };

export default function ScreenCapture() {
  const shortcut = useShortcutKeys().capture;
  const [shot, setShot] = useState<Shot | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Haciendo la foto, o eligiendo ya la zona */
  const busyRef = useRef(false);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!shortcut) return;
    const onKeyDown = async (e: KeyboardEvent) => {
      if (!matchShortcut(e, shortcut)) return;
      // Si se cambia por una letra suelta, al escribir es solo una letra
      if (isTyping(e.target) && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (e.repeat || busyRef.current) return;
      busyRef.current = true;
      setNotice(null);
      try {
        const blob = await captureScreen();
        setShot({ blob, url: URL.createObjectURL(blob) });
      } catch (error) {
        busyRef.current = false;
        // Dijo que no al permiso: ya lo sabe
        if (error instanceof DOMException && error.name === "NotAllowedError") return;
        setNotice("No se ha podido hacer la captura");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  const close = () => {
    if (shot) URL.revokeObjectURL(shot.url);
    busyRef.current = false;
    setShot(null);
  };
  const copy = async (png: Blob | Promise<Blob>) => {
    close();
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      forgetSystemCopy(); // al pegar vale la captura, no lo último copiado del dibujo
      setNotice("Captura copiada");
    } catch {
      setNotice("No se ha podido copiar la captura");
    }
  };

  return (
    <>
      <Dialog
        open={shot !== null}
        onClose={close}
        bare
        closeOnBackdrop={false}
        className="fixed inset-0 m-0 p-0 size-full max-w-none max-h-none overflow-hidden bg-abyss text-fg outline-none"
      >
        {shot && <Picker shot={shot} onCopy={(png) => void copy(png)} onCancel={close} />}
      </Dialog>
      {notice && (
        <p
          // popover: por encima también de un dialog abierto
          popover="manual"
          ref={(el) => el?.showPopover()}
          role="status"
          className="dialog-box [--px-corner:3px] [--px-border:2px] fixed! inset-auto bottom-36 left-1/2 -translate-x-1/2 bg-transparent px-3 py-1.5 text-sm text-ice pointer-events-none"
        >
          {notice}
        </p>
      )}
    </>
  );
}

function Picker({
  shot,
  onCopy,
  onCancel,
}: {
  shot: Shot;
  onCopy: (png: Blob | Promise<Blob>) => void;
  onCancel: () => void;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  /** En px de pantalla */
  const [corners, setCorners] = useState<{ from: Point; to: Point } | null>(null);

  // capture: antes que los demás. Si debajo hay otro dialog, Esc cerraría ese
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) onCancel();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onCancel]);

  /** Lo marcado, sin salirse de la foto, en px de la foto */
  const zoneOf = (from: Point, to: Point) => {
    const image = imageRef.current;
    if (!image?.naturalWidth) return null;
    const { naturalWidth, naturalHeight, clientWidth, clientHeight } = image;
    // object-contain: ocupa todo lo que cabe, centrada
    const scale = Math.max(naturalWidth / clientWidth, naturalHeight / clientHeight);
    const toImage = (n: number, room: number, size: number) =>
      Math.min(size, Math.max(0, Math.round((n - (room - size / scale) / 2) * scale)));
    const inX = (x: number) => toImage(x, clientWidth, naturalWidth);
    const inY = (y: number) => toImage(y, clientHeight, naturalHeight);
    const x = inX(Math.min(from.x, to.x)), y = inY(Math.min(from.y, to.y));
    const width = inX(Math.max(from.x, to.x)) - x;
    const height = inY(Math.max(from.y, to.y)) - y;
    return width > 0 && height > 0 ? { image, x, y, width, height } : null;
  };

  const at = (e: PointerEvent): Point => ({ x: e.clientX, y: e.clientY });
  const finish = (to: Point) => {
    if (!corners) return;
    const { from } = corners;
    setCorners(null);
    const zone = zoneOf(from, to);
    if (!zone || Math.hypot(to.x - from.x, to.y - from.y) < MIN_DRAG) return;
    const canvas = document.createElement("canvas");
    canvas.width = zone.width;
    canvas.height = zone.height;
    canvas.getContext("2d")!.drawImage(zone.image, -zone.x, -zone.y);
    onCopy(toPng(canvas));
  };

  return (
    <div
      className="fixed inset-0 touch-none select-none"
      style={{ cursor: cursorCss("crosshair") }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setCorners({ from: at(e), to: at(e) });
      }}
      onPointerMove={(e) => corners && setCorners({ ...corners, to: at(e) })}
      onPointerUp={(e) => finish(at(e))}
      onPointerCancel={() => setCorners(null)}
    >
      <img
        ref={imageRef}
        src={shot.url}
        alt="Lo que se veía al hacer la captura"
        draggable={false}
        // En la web, el aviso de "compartiendo" cambia el alto: que no se deforme
        className="absolute inset-0 size-full object-contain"
      />
      {corners ? (
        // La sombra oscurece todo lo que se queda fuera
        <div
          className="absolute outline-1 outline-dashed outline-glow shadow-[0_0_0_200vmax_rgb(5_11_26/0.6)] pointer-events-none"
          style={{
            left: Math.min(corners.from.x, corners.to.x),
            top: Math.min(corners.from.y, corners.to.y),
            width: Math.abs(corners.to.x - corners.from.x),
            height: Math.abs(corners.to.y - corners.from.y),
          }}
        />
      ) : (
        <>
          <div className="absolute inset-0 bg-abyss/40 pointer-events-none" />
          <div
            className="absolute top-8 inset-x-0 mx-auto w-fit flex items-center gap-3 text-sm"
            onPointerDown={(e) => e.stopPropagation()} // no empieza a marcar
          >
            <p className="dialog-box [--px-corner:3px] [--px-border:2px] px-3 py-2">
              Arrastra para copiar una parte · Esc: cancelar
            </p>
            <button
              type="button"
              onClick={() => onCopy(shot.blob)}
              className="dialog-box [--px-corner:3px] [--px-border:2px] px-3 py-2 clic-btn cursor-pointer"
            >
              Copiar todo
            </button>
          </div>
        </>
      )}
    </div>
  );
}
