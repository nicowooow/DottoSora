import type { FormSuggestion } from "@dottosora/tools";

type FormKind = FormSuggestion["forms"][number]["kind"];

export const FORM_LABELS: Record<FormKind, string> = {
  line: "Línea",
  arrow: "Flecha",
  arc: "Arco",
  polyline: "Líneas rectas",
  circle: "Círculo",
  ellipse: "Elipse",
  triangle: "Triángulo",
  square: "Cuadrado",
  rect: "Rectángulo",
  rhombus: "Rombo",
  quad: "Cuadrilátero",
  pentagon: "Pentágono",
  hexagon: "Hexágono",
  star: "Estrella",
  polygon: "Polígono",
};
