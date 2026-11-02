import { Link } from "@router/router";
import Brand from "./brand";
import UseSvg from "./use-svg";
import Menu from "./menu";
import type { ItemsMenu } from "./interface/items-menu";
import Dialog from "./dialog";
import { useState } from "react";
import ColorPill from "./color-pill";
import { useColor } from "@/context/color-context";

export default function Header({ className }: { className?: string }) {
  const [openSetting, setOpenSetting] = useState<boolean>(false);

  const { listColors, colorPage, setColorpage } = useColor();

  const undo = () => {};
  const redo = () => {};
  const zoomIn = () => {};
  const zoomOut = () => {};
  const toggleGrid = () => {};
  const toggleRuler = () => {};
  const openBrushPanel = () => {};
  const openSettings = () => {
    setOpenSetting(true);
  };
  const goHome = () => {};

  const topActions: ItemsMenu[] = [
    { tool: undo, icon: "undo-2", title: "Deshacer", shortcut: "Mod+Z" },
    { tool: redo, icon: "redo-2", title: "Rehacer", shortcut: "Mod+Shift+Z" },
    { tool: zoomIn, icon: "zoom-in", title: "Acercar", shortcut: "Mod+=" },
    { tool: zoomOut, icon: "zoom-out", title: "Alejar", shortcut: "Mod+-" },
    {
      tool: toggleGrid,
      icon: "grid-3x3",
      title: "Cuadrícula",
      shortcut: "Mod+'",
    },
    { tool: toggleRuler, icon: "ruler", title: "Regla", shortcut: "Shift+R" },
    {
      tool: openBrushPanel,
      icon: "sliders-horizontal",
      title: "Ajustes del pincel",
      shortcut: "Shift+B",
    },
    {
      tool: openSettings,
      icon: "settings",
      title: "Ajustes",
      shortcut: "Mod+,",
    },
    { tool: goHome, icon: "house", title: "Inicio", shortcut: null },
  ];

  return (
    <header
      className={`flex flex-row items-center justify-between fixed top-0 left-2 z-10 ${className}`}
    >
      <Dialog
        open={openSetting}
        onClose={() => setOpenSetting(false)}
        title="Ajustes"
      >
        <div>
          <h4>Color de hoja</h4>
          <div
            className="p-4"
            style={{
              display: "grid",
              gridTemplateRows: "repeat(2, 1fr)",
              gridTemplateColumns: "repeat(3, 1fr)",
            }}
          >
            {listColors.map((color) => (
              <ColorPill
                checked={colorPage === color.color}
                checkedOption={setColorpage}
                color={color.color}
                name={color.name}
                key={color.name}
              />
            ))}
          </div>
        </div>
      </Dialog>
      <div className="w-auto ">
        <Link
          href="/"
          aria-label="Volver al inicio"
          className="group flex flex-row items-center"
        >
          <UseSvg
            icon="arrow-back"
            titleSvg="volver"
            pathSpray="/svg/arrows.svg"
            className="text-(--color-ice) size-8 opacity-50 group-hover:opacity-100"
          />
          <Brand size="text-lg" />
        </Link>
      </div>
      <div className="fixed top-2 right-2">
        <Menu
          items={topActions}
          pathSpray="/svg/actions.svg"
          className="flex flex-row gap-2"
          direction="horizontal-up"
        />
      </div>
    </header>
  );
}
