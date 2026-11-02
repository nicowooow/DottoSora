import { Link, navigate } from "@router/router";
import Brand from "../ui/brand";
import Menu from "../ux/menu";
import type { ItemsMenu } from "../types/items-menu";
import Dialog from "../ux/dialog";
import { useState } from "react";
import SettingsPanel from "../panels/settings-panel";
import { useColor } from "@/context/color-context";
import { useProject } from "@/context/project-context";
import { DEFAULT_SETTINGS, saveSettings } from "@/settings/user-settings";
import BrushPanel from "../panels/brush-panel";

export default function Header({ className }: { className?: string }) {
  const [openSetting, setOpenSetting] = useState<boolean>(false);
  const [openBrush, setOpenBrush] = useState<boolean>(false);

  const { colorPage } = useColor();
  const { close } = useProject();
  // "guardar" del dialog: guarda las preferencias en el navegador y cierra
  const saveConfig = () => {
    saveSettings({ ...DEFAULT_SETTINGS, colorPage });
    setOpenSetting(false);
  };
  const saveBrush = () => {
    saveSettings({ ...DEFAULT_SETTINGS, colorPage });
    setOpenSetting(false);
  };

  const undo = () => {};
  const redo = () => {};
  const zoomIn = () => {};
  const zoomOut = () => {};
  const toggleGrid = () => {};
  const toggleRuler = () => {};
  const openBrushPanel = () => {
    setOpenBrush(true);
  };
  const openSettings = () => {
    setOpenSetting(true);
  };
  // Salir al inicio CIERRA el proyecto: al volver a dibujar sale el menú.
  // (Refrescar o el botón "atrás" del navegador no pasan por aquí: sigue abierto)
  const goHome = () => {
    close();
    navigate("/");
  };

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
        saveAction={saveConfig}
        onClose={() => setOpenSetting(false)}
        title="Ajustes"
        className="m-auto bg-transparent text-fg backdrop:bg-abyss/10 w-[min(34rem,calc(100vw-2rem))]"
      >
        <SettingsPanel onClose={() => setOpenSetting(false)} />
      </Dialog>
      <Dialog
        open={openBrush}
        saveAction={saveBrush}
        onClose={() => setOpenBrush(false)}
        title="Pincel"
        className="m-auto bg-transparent text-fg backdrop:bg-abyss/10 w-[min(34rem,calc(100vw-2rem))]"
      >
        <BrushPanel onClose={() => setOpenSetting(false)} />
      </Dialog>
      <div className="w-auto ">
        <Link
          href="/"
          aria-label="Volver al inicio"
          onClick={close}
          className="group flex flex-row items-center"
        >
          <Brand size="text-lg opacity-70" />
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
