import type { Editor, Layers } from "@dottosora/tools";
import { ACTIONS, useShortcutKeys, type ActionId } from "@/settings/shortcuts";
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

  const keys = useShortcutKeys();
  const action = (id: ActionId, icon: string, tool: () => void, active?: boolean): ItemsMenu => ({
    tool, icon, active, title: ACTIONS[id].title, shortcut: keys[id],
  });
  const topActions = [
    action("undo", "undo-2", undo),
    action("redo", "redo-2", redo),
    action("zoomIn", "zoom-in", zoomIn),
    action("zoomOut", "zoom-out", zoomOut),
    action("layers", "layers", onToggleLayers, layersOn),
    action("grid", "grid-3x3", onToggleGrid, gridOn),
    action("ruler", "ruler", onToggleRuler, rulerOn),
    action("toolPanel", "sliders-horizontal", onToggleToolPanel),
    action("import", "upload", onImport),
    action("export", "download", onExport),
    action("settings", "settings", openSettings),
    action("home", "house", goHome),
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
