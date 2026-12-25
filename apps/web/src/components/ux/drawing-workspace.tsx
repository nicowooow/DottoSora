// Un dibujo abierto: cabecera + lienzo + menú de herramientas, unidos por el editor.
import { useEffect, useState } from "react";
import type { TextRequest, ToolSettings } from "@dottosora/tools";
import Header from "@components/layout/header";
import ColorPicker from "@components/inputs/color-picker/color-picker";
import ObjectPanel from "@components/panels/object-panel";
import ToolPanel from "@components/panels/tool-panel";
import { useProject } from "@/context/project-context";
import { allowedColor } from "@/drawing/allowed-color";
import { createProjectEditor } from "@/drawing/create-project-editor";
import { loadToolSettings, saveToolSettings, toolSetups } from "@/settings/tool-settings";
import { TOOL_ITEMS, type ToolId } from "@/drawing/tool-items";
import type { Project } from "@/project/types";
import { isTyping, useShortcuts } from "@utils/select-shortcut";
import { useEscape } from "@utils/use-escape";
import DrawingSurface from "./drawing-surface";
import Menu from "./menu";
import SidePanel from "./side-panel";

const DEFAULT_COLOR = "#5FE6F0";

export default function DrawingWorkspace({
  project,
  toolIds,
  onOpenMenu,
}: {
  project: Project;
  toolIds: ToolId[];
  onOpenMenu: () => void;
}) {
  const { setProject } = useProject();
  // La anterior se recuerda para que el cuentagotas pueda volver a ella
  const [tool, setTool] = useState<{
    current: ToolId | null;
    previous: ToolId | null;
  }>({ current: "pencil", previous: null });
  const toolId = tool.current;
  const [panelOpen, setPanelOpen] = useState(false);
  const setToolId = (id: ToolId | null) => {
    if (id === toolId) return;
    setPanelOpen(false); // eran los ajustes de la que se deja
    setTool({ current: id, previous: toolId });
  };

  const [color, setColorState] = useState(() => allowedColor(project, DEFAULT_COLOR));
  // Cada herramienta tiene los suyos: cambiar el grosor del lápiz no toca la goma
  const setups = toolSetups(project.mode);
  const [settings, setSettings] = useState(() => loadToolSettings(project.mode));
  // Sobre los iniciales: si se añade un ajuste con la página abierta (al
  // desarrollar), los que hay en memoria no lo tienen
  const activeId = toolId ?? "pencil";
  const style = { ...setups[activeId]?.initial, ...settings[activeId], color };

  const [colorOpen, setColorOpen] = useState(false);
  const [textRequest, setTextRequest] = useState<TextRequest | null>(null);

  const setColor = (next: string) => setColorState(allowedColor(project, next));

  const changeSettings = (id: ToolId, next: ToolSettings) => {
    const all = { ...settings, [id]: next };
    setSettings(all);
    saveToolSettings(project.mode, all);
  };

  // Uno por dibujo: DrawingPage monta este componente de nuevo al abrir otro
  const [{ editor, objects }] = useState(() =>
    createProjectEditor(project, style, {
      onChange: (update) => setProject((p) => p && update(p)),
      onPickColor: setColor,
      onEditText: setTextRequest,
      onToolDone: () =>
        setTool((t) =>
          t.previous ? { current: t.previous, previous: t.current } : t,
        ),
    }),
  );
  useEffect(() => editor.setTool(toolId), [editor, toolId]);
  // Después de setTool: al cambiar, la pluma termina su curva con sus propios ajustes
  useEffect(() => editor.setStyle(style), [editor, style]);

  const items = toolIds.map((id) => ({
    ...TOOL_ITEMS[id],
    tool: () => (id === "color" ? setColorOpen((open) => !open) : setToolId(id)),
  }));
  useShortcuts(items);

  // Supr, Enter... son de la herramienta activa (borrar selección, acabar curva)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || document.querySelector("dialog[open]")) return;
      // Las flechas mueven el deslizador u opción que tenga el foco
      if (e.target instanceof HTMLInputElement && e.key.startsWith("Arrow")) return;
      if (editor.key(e.key, e.shiftKey)) e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor]);

  // Esc, un paso cada vez: cierra el color, los ajustes, cancela lo que esté a medias,
  // suelta la herramienta y abre el menú
  useEscape(() => {
    if (colorOpen) return setColorOpen(false);
    if (panelOpen) return setPanelOpen(false);
    if (editor.cancel()) return;
    if (toolId) setToolId(null);
    else onOpenMenu();
  });

  return (
    <>
      <Header
        className="opacity-40 hover:opacity-100 "
        editor={editor}
        onToggleToolPanel={() => setPanelOpen((open) => !open)}
      />
      <main>
        <DrawingSurface
          project={project}
          editor={editor}
          textRequest={textRequest}
          onTextDone={() => setTextRequest(null)}
        />
        {colorOpen && (
          <ColorPicker
            project={project}
            color={color}
            onChange={setColor}
          />
        )}
        {panelOpen && (
          <SidePanel
            title={toolId ? TOOL_ITEMS[toolId].title : "Ajustes"}
            onClose={() => setPanelOpen(false)}
          >
            {objects && (toolId === "select" || toolId === "lasso") && (
              <ObjectPanel editor={editor} objects={objects} keepRatio={style.keepRatio} />
            )}
            <ToolPanel
              toolId={toolId}
              setup={toolId && setups[toolId]}
              style={style}
              pixelArt={project.mode === "pixel-art"}
              onChange={(next) => toolId && changeSettings(toolId, next)}
              onFitView={() => editor.fitView()}
            />
          </SidePanel>
        )}
        <Menu
          items={items}
          currentOption={toolId ? TOOL_ITEMS[toolId].title : ""}
          pathSpray="/svg/tools.svg"
          direction="horizontal-down"
          className="fixed bottom-2 left-1/2 -translate-x-1/2 gap-3 text-ice flex flex-row opacity-40 hover:opacity-100 "
        />
      </main>
    </>
  );
}
