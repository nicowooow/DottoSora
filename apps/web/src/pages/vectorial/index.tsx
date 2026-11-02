import Header from "@components/header";
import type { ItemsMenu } from "@components/interface/items-menu";
import Menu from "@components/menu";
import Layout from "@layouts/layout";
import VectorialCanvas from "./components/vectorial-cavas";

export default function Vectorial() {
  const lasso = () => {};
  const select = () => {};
  const hand = () => {};
  const pencil = () => {};
  const pen = () => {};
  const brush = () => {};
  const highlighter = () => {};
  const eraser = () => {};
  const bezier = () => {};
  const nodes = () => {};
  const eyedropper = () => {};
  const color = () => {};
  const line = () => {};
  const rect = () => {};
  const ellipse = () => {};
  const text = () => {};

  const items: ItemsMenu[] = [
    {
      tool: select,
      icon: "mouse-pointer-2",
      title: "Seleccionar",
      shortcut: "V",
    },
    { tool: lasso, icon: "lasso", title: "Lazo", shortcut: "L" },
    { tool: hand, icon: "hand", title: "Mano", shortcut: "H" },
    { tool: pencil, icon: "pencil", title: "Lápiz", shortcut: "P" },
    { tool: pen, icon: "pen", title: "Bolígrafo", shortcut: "N" },
    { tool: brush, icon: "brush", title: "Pincel", shortcut: "B" },
    {
      tool: highlighter,
      icon: "highlighter",
      title: "Resaltador",
      shortcut: "M",
    },
    { tool: eraser, icon: "eraser", title: "Goma", shortcut: "E" },
    { tool: bezier, icon: "pen-tool", title: "Pluma", shortcut: "Shift+P" },
    { tool: nodes, icon: "spline", title: "Editar nodos", shortcut: "A" },
    { tool: eyedropper, icon: "pipette", title: "Cuentagotas", shortcut: "I" },
    { tool: color, icon: "palette", title: "Color", shortcut: "C" },
    { tool: line, icon: "minus", title: "Línea", shortcut: "Shift+L" },
    { tool: rect, icon: "square", title: "Rectángulo", shortcut: "R" },
    { tool: ellipse, icon: "circle", title: "Elipse", shortcut: "O" },
    { tool: text, icon: "type", title: "Texto", shortcut: "T" },
  ];
  return (
    <Layout>
      <Header className="opacity-40 hover:opacity-100 " />
      <main>
        <VectorialCanvas />
        <Menu
          items={items}
          pathSpray="/svg/tools.svg"
          direction="horizontal-down"
          className="fixed bottom-2 left-1/2 -translate-x-1/2 gap-3 text-ice flex flex-row opacity-40 hover:opacity-100 "
        />
      </main>
    </Layout>
  );
}
