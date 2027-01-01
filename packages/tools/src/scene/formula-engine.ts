// MathJax: convierte LaTeX en curvas. Pesa mucho, así que solo se carga cuando hay
// alguna fórmula (formula.ts). Funciona sin internet y sin instalar letras.
import type { LiteElement } from "mathjax-full/js/adaptors/lite/Element.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { mathjax } from "mathjax-full/js/mathjax.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { measureText } from "./text-font";
// Cada uno añade sus órdenes. Fuera quedan los que cargan archivos o meten HTML
import "mathjax-full/js/input/tex/ams/AmsConfiguration.js";
import "mathjax-full/js/input/tex/base/BaseConfiguration.js";
import "mathjax-full/js/input/tex/boldsymbol/BoldsymbolConfiguration.js";
import "mathjax-full/js/input/tex/braket/BraketConfiguration.js";
import "mathjax-full/js/input/tex/cancel/CancelConfiguration.js";
import "mathjax-full/js/input/tex/cases/CasesConfiguration.js";
import "mathjax-full/js/input/tex/color/ColorConfiguration.js";
import "mathjax-full/js/input/tex/gensymb/GensymbConfiguration.js";
import "mathjax-full/js/input/tex/mathtools/MathtoolsConfiguration.js";
import "mathjax-full/js/input/tex/mhchem/MhchemConfiguration.js";
import "mathjax-full/js/input/tex/newcommand/NewcommandConfiguration.js";
import "mathjax-full/js/input/tex/upgreek/UpgreekConfiguration.js";

const adaptor = liteAdaptor();
// Las tildes y la ñ no están en la letra de MathJax: salen con la del sistema. Sin
// navegador detrás les supondría el mismo ancho a todas, y quedarían huecos
adaptor.nodeSize = (node) => {
  const look = (name: string) => adaptor.getAttribute(node as LiteElement, name) ?? "";
  const font = `${look("font-style")} ${look("font-weight")} ${look("font-size")} ${look("font-family") || "serif"}`;
  return [measureText(adaptor.textContent(node as LiteElement), font.trim()).width / 1000, 0.8];
};
RegisterHTMLHandler(adaptor);

// Cada fórmula con el suyo: si no, un \newcommand de una valdría en todas
const newInput = () =>
  new TeX({
    packages: [
      "base", "ams", "boldsymbol", "braket", "cancel", "cases", "color", "gensymb", "mathtools",
      "mhchem", "newcommand", "upgreek",
    ],
    // Si está mal escrita, falla, en vez de dibujar el error
    formatError: (_: unknown, error: Error) => {
      throw error;
    },
  });

export type SvgNode = { kind: string; text: string; attributes: Record<string, string>; children: SvgNode[] };

/** El <svg> de la fórmula. Mide 1000 por cada tamaño de letra. Falla si está mal escrita */
export function formulaToSvg(tex: string, display: boolean): { node: SvgNode; markup: string } {
  // fontCache none: cada letra lleva su curva, sin referencias a otra parte
  const page = mathjax.document("", { InputJax: newInput(), OutputJax: new SVG({ fontCache: "none" }) });
  const svg = adaptor.firstChild(page.convert(withoutTags(tex), { display })) as LiteElement;
  const node = toNode(svg);
  return { node, markup: adaptor.innerHTML(svg) };
}

/** La numeración se coloca según el ancho de la página, y aquí no hay: va detrás */
const withoutTags = (tex: string) =>
  tex
    .replace(/\\label\{[^}]*\}/g, "")
    .replace(/\\tag(\*?)\{([^}]*)\}/g, (_, star, name) => `\\qquad\\text{${star ? name : `(${name})`}}`);

/** Las líneas de las tablas: MathJax les da el grosor en una hoja de estilos aparte */
function withLineStyle(attributes: Record<string, string>): Record<string, string> {
  if (!("data-line" in attributes) && !("data-frame" in attributes)) return attributes;
  const dashed = attributes.class?.includes("mjx-dashed"), dotted = attributes.class?.includes("mjx-dotted");
  return {
    "stroke-width": "70",
    fill: "none",
    ...(dashed && { "stroke-dasharray": "140" }),
    ...(dotted && { "stroke-dasharray": "0,140", "stroke-linecap": "round" }),
    ...attributes,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- el árbol de MathJax no tiene tipos útiles
function toNode(node: any): SvgNode {
  const kind = adaptor.kind(node);
  if (kind === "#text") return { kind, text: adaptor.value(node), attributes: {}, children: [] };
  const attributes = withLineStyle(
    Object.fromEntries(adaptor.allAttributes(node).map(({ name, value }) => [name, value])),
  );
  for (const [name, value] of Object.entries(attributes)) adaptor.setAttribute(node, name, value);
  return {
    kind,
    text: "",
    attributes,
    children: adaptor.childNodes(node).map(toNode),
  };
}
