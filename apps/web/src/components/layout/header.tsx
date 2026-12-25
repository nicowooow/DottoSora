import type { Editor } from "@dottosora/tools";
import { useShortcuts } from "@utils/select-shortcut";
import { navigate } from "@router/router";
import Menu from "../ux/menu";
import type { ItemsMenu } from "../types/items-menu";
import Dialog from "../ux/dialog";
import { useState, type ReactNode } from "react";
import SettingsPanel from "../panels/settings-panel";
import { useColor } from "@/context/color-context";
import { useProject } from "@/context/project-context";
import { DEFAULT_SETTINGS, saveSettings } from "@/settings/user-settings";

export default function Header({
  className,
  editor,
  toolTitle,
  toolPanel,
}: {
  className?: string;
  /** El dibujo abierto: deshacer, rehacer y zoom */
  editor: Editor;
  /** Herramienta activa, para el título de sus ajustes */
  toolTitle: string | null;
  /** Contenido de "Ajustes de la herramienta" */
  toolPanel: ReactNode;
}) {
  const [openSetting, setOpenSetting] = useState<boolean>(false);
  const [openTool, setOpenTool] = useState<boolean>(false);

  const { colorPage } = useColor();
  const { close, leave } = useProject();
  // "guardar" del dialog: guarda las preferencias en el navegador y cierra
  const saveConfig = () => {
    saveSettings({ ...DEFAULT_SETTINGS, colorPage });
    setOpenSetting(false);
  };

  const undo = () => editor.undo();
  const redo = () => editor.redo();
  const zoomIn = () => editor.zoom(1.25);
  const zoomOut = () => editor.zoom(1 / 1.25);
  const toggleGrid = () => {};
  const toggleRuler = () => {};
  const openToolPanel = () => {
    setOpenTool(true);
  };
  const openSettings = () => {
    setOpenSetting(true);
  };
  // Salir al inicio CIERRA el proyecto: al volver a dibujar sale el menú.
  // (Refrescar o el botón "atrás" del navegador no pasan por aquí: sigue abierto)
  const goHome = () =>
    leave(() => {
      close();
      navigate("/");
    });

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
      tool: openToolPanel,
      icon: "sliders-horizontal",
      title: "Ajustes de la herramienta",
      shortcut: "S",
    },
    {
      tool: openSettings,
      icon: "settings",
      title: "Ajustes",
      shortcut: "Mod+,",
    },
    { tool: goHome, icon: "house", title: "Inicio", shortcut: null },
  ];

  useShortcuts(topActions);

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
        open={openTool}
        onClose={() => setOpenTool(false)}
        title={toolTitle ? `Ajustes · ${toolTitle}` : "Ajustes de la herramienta"}
        className="m-auto bg-transparent text-fg backdrop:bg-abyss/10 w-[min(34rem,calc(100vw-2rem))]"
      >
        {toolPanel}
      </Dialog>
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
