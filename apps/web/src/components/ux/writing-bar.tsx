// Aviso pequeño sobre las herramientas: pasar a texto lo que se acaba de
// escribir a mano. Se va solo al seguir dibujando.
import { useEffect, useState } from "react";
import type { Objects, StrokeElement, ToolSettings } from "@dottosora/tools";
import { looksWritten, readHandwriting } from "@/drawing/handwriting";
import { Action } from "../ui/action";

type Offer = { strokes: StrokeElement[]; texts: string[] };

export default function WritingBar({
  objects,
  look,
  raised,
}: {
  objects: Objects;
  /** Cómo será el texto: los ajustes de la herramienta Texto */
  look: Pick<ToolSettings, "font" | "bold" | "italic">;
  /** La barra de formas ocupa su sitio: se pone encima */
  raised: boolean;
}) {
  const [offer, setOffer] = useState<Offer | null>(null);

  useEffect(() => {
    /** Lo último que se pidió leer: una respuesta tardía ya no vale */
    let current: StrokeElement[] | null = null;
    const stop = objects.watchWriting((strokes) => {
      current = strokes;
      if (!strokes) return setOffer(null);
      readHandwriting(strokes)
        .then((texts) => {
          const good = texts.filter((text) => looksWritten(text, strokes));
          if (current === strokes && good.length > 0) setOffer({ strokes, texts: good.slice(0, 3) });
        })
        .catch(() => {}); // sin reconocedor instalado: no se ofrece
    });
    return () => {
      current = null;
      stop();
      setOffer(null);
    };
  }, [objects]);

  if (!offer) return null;
  return (
    <section
      aria-label="Pasar a texto"
      className={`dialog-box [--px-corner:3px] [--px-border:2px] fixed! ${raised ? "bottom-36" : "bottom-20"} inset-x-0 mx-auto w-fit z-10 max-w-[calc(100vw-1rem)] px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-sm text-fg`}
    >
      <span className="text-muted">Pasar a texto:</span>
      {offer.texts.map((text) => (
        <Action key={text} onClick={() => objects.writingToText(offer.strokes, text, look)}>
          {text.length > 40 ? `${text.slice(0, 40)}…` : text}
        </Action>
      ))}
      <button
        type="button"
        title="Cerrar"
        aria-label="Cerrar"
        onClick={() => setOffer(null)}
        className="cursor-pointer px-2 text-muted hover:text-fg"
      >
        ✕
      </button>
    </section>
  );
}
