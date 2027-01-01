// El "contrato": qué es una herramienta y qué puede pedirle al editor.
// Doc = el dibujo: SceneDoc (Canvas y Vectorial) o PixelDoc (Pixel Art).
import type { Color, Point } from "@dottosora/core";
import type { Form, FormKind } from "@dottosora/vector";
import type { ToolSettings } from "./settings";

/** Color activo + ajustes de la herramienta activa */
export type ToolStyle = ToolSettings & { color: Color };

export type ToolPointer = {
  /** Posición en el dibujo (ya sin zoom ni desplazamiento) */
  point: Point;
  /** Posición en la pantalla, en px */
  screen: Point;
  /** Momento del movimiento, en ms */
  time: number;
  shift: boolean;
  /** Zoom: 8 / scale = 8 px de pantalla medidos en el dibujo */
  scale: number;
};

export type TextRequest = {
  at: Point;
  value: string;
  size: number;
  font: string;
  bold: boolean;
  italic: boolean;
  /** Se escribe el código LaTeX */
  latex: boolean;
  /** null = sin salto de línea automático */
  maxWidth: number | null;
  align: "left" | "center" | "right";
  /** En tamaños de letra */
  lineHeight: number;
  color: Color;
  /** null = cancelado */
  done: (text: string | null) => void;
};

/** "¿Querías hacer un círculo?" sobre lo último que se dibujó */
export type FormSuggestion = {
  /** De más a menos parecida */
  forms: Form[];
  /** null = como se dibujó */
  chosen: FormKind | null;
  choose: (kind: FormKind | null) => void;
};

/** Lo que el editor ofrece a cada herramienta */
export type ToolHost<Doc> = {
  /** El dibujo confirmado (sin la vista previa) */
  doc: () => Doc;
  /** Lo que se ve ahora: la vista previa, si la hay */
  shown: () => Doc;
  style: () => ToolStyle;
  /** Enseña un cambio sin guardarlo en el historial. null = quitarlo */
  preview: (doc: Doc | null) => void;
  /**
   * Guarda el cambio: un paso de deshacer. Los seguidos con el mismo group
   * cuentan como uno solo.
   */
  commit: (doc: Doc, group?: string) => void;
  /** Repinta (cuando solo cambia lo de drawOverlay) */
  redraw: () => void;
  pan: (dx: number, dy: number) => void;
  pickColor: (color: Color) => void;
  /** La herramienta terminó: vuelve a la que se usaba antes */
  done: () => void;
  /** Pide a la interfaz una caja de texto */
  editText: (request: TextRequest) => void;
  /** null = quitar la sugerencia */
  suggest: (suggestion: FormSuggestion | null) => void;
};

export type Tool<Doc> = {
  /** Cursor CSS, o uno que CSS no tiene: "rotate" (girar) y "draw" (dibujar a mano) */
  cursor: string;
  down?: (e: ToolPointer, host: ToolHost<Doc>) => void;
  /** También llega sin pulsar (la pluma lo usa para la vista previa) */
  move?: (e: ToolPointer, host: ToolHost<Doc>, pressed: boolean) => void;
  up?: (e: ToolPointer, host: ToolHost<Doc>) => void;
  /** El puntero salió del dibujo */
  out?: (host: ToolHost<Doc>) => void;
  /** ¿Pulsar aquí movería, escalaría o giraría lo elegido? */
  holds?: (e: ToolPointer, host: ToolHost<Doc>) => boolean;
  /** Teclas como "Delete" o "Enter". true = la usó */
  key?: (key: string, host: ToolHost<Doc>, shift: boolean) => boolean;
  /** Esc: deja lo que esté a medias. true = había algo que cancelar */
  cancel?: (host: ToolHost<Doc>) => boolean;
  /** Se cambió a otra herramienta */
  leave?: (host: ToolHost<Doc>) => void;
  /** Guías encima del dibujo (selección, nodos...). No forman parte de él */
  drawOverlay?: (ctx: CanvasRenderingContext2D, scale: number, host: ToolHost<Doc>) => void;
};
