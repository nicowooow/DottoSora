import type { Editor, Layers } from "@dottosora/tools";
import { useShortcuts } from "@utils/select-shortcut";
import { navigate } from "@router/router";
import Menu from "../ux/menu";
import type { ItemsMenu } from "../types/items-menu";
import Dialog from "../ux/dialog";
import { useState } from "react";
import SettingsPanel from "../panels/settings-panel";
import { useProject } from "@/context/project-context";

export default function Header({
  className,
  editor,
  layers,
  layersOn,
  onToggleLayers,
  onToggleToolPanel,
  gridOn,
  onToggleGrid,
  rulerOn,
  onToggleRuler,
  onImport,
  onExport,
}: {
  className?: string;
  /** El dibujo abierto: deshacer, rehacer y zoom */
  editor: Editor;
  layers: Layers;
  layersOn: boolean;
  onToggleLayers: () => void;
  /** Abre o cierra el menú lateral con los ajustes de la herramienta */
  onToggleToolPanel: () => void;
  gridOn: boolean;
  onToggleGrid: () => void;
  rulerOn: boolean;
  onToggleRuler: () => void;
  onImport: () => void;
  onExport: () => void;
}) {
  const [openSetting, setOpenSetting] = useState<boolean>(false);

  const { close, leave, saveName } = useProject();
  // Con Esc el foco puede seguir en el nombre: se guarda también al cerrar.
  // Si falla, sigue como cambio sin guardar y avisará al salir
  const closeSettings = () => {
    setOpenSetting(false);
    saveName().catch(() => {});
  };

  const undo = () => editor.undo();
  const redo = () => editor.redo();
  const zoomIn = () => editor.zoom(1.25);
  const zoomOut = () => editor.zoom(1 / 1.25);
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
      tool: onToggleLayers,
      active: layersOn,
      icon: "layers",
      title: "Capas",
      shortcut: "Shift+C",
    },
    {
      tool: onToggleGrid,
      active: gridOn,
      icon: "grid-3x3",
      title: "Cuadrícula",
      shortcut: "Mod+'",
    },
    {
      tool: onToggleRuler,
      active: rulerOn,
      icon: "ruler",
      title: "Regla",
      shortcut: "Shift+R",
    },
    {
      tool: onToggleToolPanel,
      icon: "sliders-horizontal",
      title: "Ajustes de la herramienta",
      shortcut: "S",
    },
    { tool: onImport, icon: "upload", title: "Importar", shortcut: "Mod+I" },
    { tool: onExport, icon: "download", title: "Exportar", shortcut: "Mod+E" },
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
        onClose={closeSettings}
        title="Ajustes"
        className="m-auto bg-transparent text-fg backdrop:bg-abyss/10 w-[min(34rem,calc(100vw-2rem))]"
      >
        <SettingsPanel layers={layers} onClose={closeSettings} />
      </Dialog>
      <div className="fixed top-[calc(0.5rem+var(--ruler))] right-2">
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
