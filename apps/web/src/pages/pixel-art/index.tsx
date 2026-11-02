import Header from "@components/header";
import type { ItemsMenu } from "@components/interface/items-menu";
import Menu from "@components/menu";
import Layout from "@layouts/layout";
import PixelArtCanvas from "./components/pixel-art-canvas";

export default function PixelArt() {
  const select = () => {};
  const lasso = () => {};
  const hand = () => {};
  const pencil = () => {};
  const eraser = () => {};
  const eyedropper = () => {};
  const color = () => {};
  const line = () => {};
  const rect = () => {};
  const ellipse = () => {};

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
    { tool: eraser, icon: "eraser", title: "Goma", shortcut: "E" },
    { tool: eyedropper, icon: "pipette", title: "Cuentagotas", shortcut: "I" },
    { tool: color, icon: "palette", title: "Color", shortcut: "C" },
    { tool: line, icon: "minus", title: "Línea", shortcut: "Shift+L" },
    { tool: rect, icon: "square", title: "Rectángulo", shortcut: "R" },
    { tool: ellipse, icon: "circle", title: "Elipse", shortcut: "O" },
  ];
  return (
    <Layout>
      <Header className="opacity-40 hover:opacity-100 " />
      <main>
        <PixelArtCanvas />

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
