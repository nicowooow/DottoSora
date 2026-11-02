import Header from "@components/layout/header";
import type { ItemsMenu } from "@components/types/items-menu";
import Menu from "@components/ux/menu";
import Layout from "@layouts/layout";
import StartDialog from "@components/ux/start-dialog";
import VectorialCanvas from "./components/vectorial-cavas";
import { useShortcuts } from "@utils/select-shortcut";
import { useState } from "react";

export default function Vectorial() {
  const lasso = () => {};
  const [currentOption, setCurrentOption] = useState("");

  const select = () => {};
  const hand = () => {};
  const pencil = () => {};
  const pen = () => {};
  const brush = () => {};
  const highlighter = () => {};
  const eraser = () => {};
  const fill = () => {};
  const bezier = () => {};
  const nodes = () => {};
  const eyedropper = () => {};
  const color = () => {};
  const line = () => {};
  const rect = () => {};
  const ellipse = () => {};
  const text = () => {};

  const tools: ItemsMenu[] = [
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
    { tool: fill, icon: "paint-bucket", title: "Relleno", shortcut: "G" },
    { tool: bezier, icon: "pen-tool", title: "Pluma", shortcut: "Shift+P" },
    { tool: nodes, icon: "spline", title: "Editar nodos", shortcut: "A" },
    { tool: eyedropper, icon: "pipette", title: "Cuentagotas", shortcut: "I" },
    { tool: color, icon: "palette", title: "Color", shortcut: "C" },
    { tool: line, icon: "minus", title: "Línea", shortcut: "Shift+L" },
    { tool: rect, icon: "square", title: "Rectángulo", shortcut: "R" },
    { tool: ellipse, icon: "circle", title: "Elipse", shortcut: "O" },
    { tool: text, icon: "type", title: "Texto", shortcut: "T" },
  ];

  // Cada tool marca su item como activo antes de ejecutarse.
  // Al envolverla aquí vale igual para el clic (Menu) que para la tecla (useShortcuts)
  const items = tools.map((item) => ({
    ...item,
    tool: () => {
      setCurrentOption(item.title);
      item.tool();
    },
  }));

  // Al pulsar el atajo de una herramienta, se ejecuta su tool
  useShortcuts(items);

  return (
    <Layout>
      <Header className="opacity-40 hover:opacity-100 " />
      <main>
        <VectorialCanvas />
        <StartDialog mode="vectorial" />
        <Menu
          items={items}
          currentOption={currentOption}
          pathSpray="/svg/tools.svg"
          direction="horizontal-down"
          className="fixed bottom-2 left-1/2 -translate-x-1/2 gap-3 text-ice flex flex-row opacity-40 hover:opacity-100 "
        />
      </main>
    </Layout>
  );
}
