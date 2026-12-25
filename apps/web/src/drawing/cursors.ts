// Los cursores de DottoSora. Propios y no los del sistema, que en cada equipo son
// otros (y con un tema de Windows, la cruz puede salir como la flecha de mover).
import arrow from "@assets/cursors/default.svg";
import pointer from "@assets/cursors/pointer.svg";
import notAllowed from "@assets/cursors/not-allowed.svg";
import crosshair from "@assets/cursors/crosshair.svg";
import pen from "@assets/cursors/pen.svg";
import move from "@assets/cursors/move.svg";
import text from "@assets/cursors/text.svg";
import grab from "@assets/cursors/grab.svg";
import grabbing from "@assets/cursors/grabbing.svg";
import rotate from "@assets/cursors/rotate.svg";
import ewResize from "@assets/cursors/ew-resize.svg";
import nsResize from "@assets/cursors/ns-resize.svg";
import nwseResize from "@assets/cursors/nwse-resize.svg";
import neswResize from "@assets/cursors/nesw-resize.svg";

/** fallback = si no carga · point = el punto que pulsa; sin valor, el centro */
const cursor = (file: string, fallback: string, point = "16 16") =>
  `url("${file}") ${point}, ${fallback}`;

export const CURSORS = {
  default: cursor(arrow, "default", "3 3"),
  pointer: cursor(pointer, "pointer", "13 4"),
  "not-allowed": cursor(notAllowed, "not-allowed"),
  crosshair: cursor(crosshair, "crosshair"),
  pen: cursor(pen, "crosshair", "4 28"),
  move: cursor(move, "move"),
  text: cursor(text, "text"),
  grab: cursor(grab, "grab"),
  grabbing: cursor(grabbing, "grabbing"),
  rotate: cursor(rotate, "grab"), // CSS no tiene uno para girar
  "ew-resize": cursor(ewResize, "ew-resize"),
  "ns-resize": cursor(nsResize, "ns-resize"),
  "nwse-resize": cursor(nwseResize, "nwse-resize"),
  "nesw-resize": cursor(neswResize, "nesw-resize"),
};
export type CursorId = keyof typeof CURSORS;

/** Los que CSS no tiene, y por cuál se cambian. draw = el que se elija para dibujar */
const FALLBACKS: Record<string, string> = { rotate: "grab", draw: "crosshair" };

/**
 * El valor para `cursor` en CSS. Las variables las pone settings/cursors.ts; sin
 * ellas (cursores del sistema, o uno sin dibujo como "none") vale el de siempre.
 */
export const cursorCss = (name: string) =>
  `var(--cursor-${name}, ${FALLBACKS[name] ?? name})`;
