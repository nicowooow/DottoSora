// Un dibujo abierto: cabecera + lienzo + menú de herramientas, unidos por el editor.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Rect } from "@dottosora/core";
import {
  formulaError, type Clip, type EditorPointer, type FormSuggestion, type TextRequest, type ToolSettings,
} from "@dottosora/tools";
import Header from "@components/layout/header";
import DrawingColorPicker from "@components/inputs/color-picker/drawing-color-picker";
import ExportPanel from "@components/panels/export-panel";
import ImportPanel, { type ImageImport } from "@components/panels/import-panel";
import LayersPanel from "@components/panels/layers-panel";
import ObjectPanel from "@components/panels/object-panel";
import PiecesPanel from "@components/panels/pieces-panel";
import PixelPanel from "@components/panels/pixel-panel";
import ToolPanel from "@components/panels/tool-panel";
import { useProject } from "@/context/project-context";
import { setOpenDrawing } from "@/mcp/app";
import { allowedColor } from "@/drawing/allowed-color";
import {
  forgetSystemCopy, getClip, isOwnCopy, readSystem, readTransfer, setClip, type External,
} from "@/drawing/clipboard";
import { imageToCells, readImage, textToCells } from "@/drawing/external-content";
import { createProjectEditor } from "@/drawing/create-project-editor";
import { RULER_SIZE } from "@/drawing/guides";
import { savePiece } from "@/materials/pieces";
import type { PieceMaterial } from "@/materials/types";
import { ACTIONS, shortcutLabel, useShortcutKeys } from "@/settings/shortcuts";
import { loadLastUsed, saveLastUsed } from "@/settings/last-used";
import { loadToolSettings, saveToolSettings, toolSetups } from "@/settings/tool-settings";
import { PIXEL_MAX_SIZE } from "@/drawing/setting-controls";
import { TOOL_ITEMS, type ToolId } from "@/drawing/tool-items";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";
import { sheetSize } from "@/project/sheet";
import type { Project } from "@/project/types";
import { isTyping, useShortcuts } from "@utils/select-shortcut";
import { useBusy } from "@utils/use-busy";
import { useEscape } from "@utils/use-escape";
import { usePanelSize } from "@utils/use-panel-size";
import Dialog from "./dialog";
import DrawingSurface from "./drawing-surface";
import { canReadHandwriting } from "@/drawing/handwriting";
import FormSuggestionBar from "./form-suggestion-bar";
import WritingBar from "./writing-bar";
import Menu from "./menu";
import SelectionBar from "./selection-bar";
import SidePanel from "./side-panel";
import TabletDialog from "./tablet-dialog";
import ZonePicker from "./zone-picker";

const DEFAULT_COLOR = "#5FE6F0";
/** Lo que se ve el aviso de "Grosor: 12", en ms */
const NOTICE_MS = 1200;
const LONG_NOTICE_MS = 6000;
/** Sin mover la vista este rato, se apunta dónde está, en ms */
const VIEW_MS = 300;

const LAYERS_KEY = "dottosora:layers-panel";
const LAYERS_SIZE_KEY = "dottosora:layers-size";
const LAYERS_SIZE = { width: 240, height: null };
/** De ancho cambia poco: no necesita ocupar más */
const LAYERS_LIMITS = { minWidth: 200, maxWidth: 360, minHeight: 160 };
/** Abierto, salvo que se cerrara o la pantalla sea estrecha */
const startsWithLayers = () => {
  try {
    const saved = readLocalStorage(LAYERS_KEY);
    return saved ? saved === "open" : window.innerWidth >= 900;
  } catch {
    return true; // localStorage bloqueado
  }
};

type ActiveTool = { current: ToolId | null; previous: ToolId | null };

export default function DrawingWorkspace({
  project,
  toolIds,
  onOpenMenu,
}: {
  project: Project;
  toolIds: ToolId[];
  onOpenMenu: () => void;
}) {
  const { setProject, setGuides, setView } = useProject();
  const [lastUsed] = useState(() =>
    loadLastUsed(project.mode, toolIds, { tool: "pencil", color: DEFAULT_COLOR }),
  );
  // La anterior se recuerda para que el cuentagotas pueda volver a ella
  const [tool, setTool] = useState<ActiveTool>({ current: lastUsed.tool, previous: null });
  // La que se usaba al elegir algo con el botón derecho: se vuelve a ella al soltarlo
  const [lender, setLender] = useState<ActiveTool | null>(null);
  const toolId = tool.current;
  const [panelOpen, setPanelOpen] = useState(false);
  /** Mis piezas. En el mismo sitio que los ajustes: se ve uno u otro */
  const [piecesOpen, setPiecesOpen] = useState(false);
  const setToolId = (id: ToolId | null) => {
    setLender(null); // elegida a propósito: se queda
    if (id === toolId) return;
    setPanelOpen(false); // eran los ajustes de la que se deja
    setTool({ current: id, previous: toolId });
  };

  const [color, setColorState] = useState(() => allowedColor(project, lastUsed.color));
  // La del botón derecho es prestada: no cuenta. Sin ninguna (Esc), queda la última
  const ownTool = lender ? lender.current : toolId;
  useEffect(() => {
    if (ownTool) saveLastUsed(project.mode, { tool: ownTool, color });
  }, [project.mode, ownTool, color]);
  // Cada herramienta tiene los suyos: cambiar el grosor del lápiz no toca la goma
  const setups = toolSetups(project.mode);
  const [settings, setSettings] = useState(() => loadToolSettings(project.mode));
  // Sobre los iniciales: si se añade un ajuste con la página abierta (al
  // desarrollar), los que hay en memoria no lo tienen
  const styleFor = (id: ToolId) => ({ ...setups[id]?.initial, ...settings[id], color });
  const style = styleFor(toolId ?? "pencil");

  const { grid, ruler } = project.guides ?? { grid: true, ruler: true };
  const [layersOpen, setLayersOpen] = useState(startsWithLayers);
  const layersSize = usePanelSize(LAYERS_SIZE_KEY, LAYERS_SIZE, LAYERS_LIMITS);
  const toggleLayers = () => {
    setLayersOpen(!layersOpen);
    try {
      saveLocalStorage(LAYERS_KEY, layersOpen ? "closed" : "open");
    } catch {
      // localStorage bloqueado: vale hasta recargar
    }
  };
  const [files, setFiles] = useState<{
    kind: "import" | "export";
    /** Lo seleccionado al abrir Exportar */
    clip?: Clip | null;
    /** La zona marcada para exportar */
    zone?: Rect;
    /** Marcándola ahora: la ventana se aparta, sin perder lo elegido */
    picking?: boolean;
  } | null>(null);
  /** Marcando lo que se queda de la imagen elegida */
  const [cropping, setCropping] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [textRequest, setTextRequest] = useState<TextRequest | null>(null);

  const [suggestion, setSuggestion] = useState<FormSuggestion | null>(null);

  const setColor = (next: string) => setColorState(allowedColor(project, next));

  const changeSettings = (id: ToolId, next: ToolSettings) => {
    const all = { ...settings, [id]: next };
    setSettings(all);
    saveToolSettings(project.mode, all);
  };

  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef(0);
  const notify = (text: string, ms = NOTICE_MS) => {
    setNotice(text);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), ms);
  };
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  // Uno por dibujo: DrawingPage monta este componente de nuevo al abrir otro
  const [{ editor, layers, objects, pixels }] = useState(() =>
    createProjectEditor(project, style, {
      onChange: (update) => setProject((p) => p && update(p)),
      onPickColor: setColor,
      onEditText: (request) =>
        setTextRequest({
          ...request,
          done: (text) => {
            request.done(text);
            if (!request.latex || !text?.trim()) return;
            void formulaError(text).then(
              (error) => error && notify(`La fórmula tiene un error: ${error}`, LONG_NOTICE_MS),
            );
          },
        }),
      onSuggest: setSuggestion,
      onBlocked: (reason) => notify(reason),
      onToolDone: () =>
        setTool((t) =>
          t.previous ? { current: t.previous, previous: t.current } : t,
        ),
    }),
  );
  // Dónde se deja la vista: para volver a abrirlo ahí y para su miniatura
  const setViewRef = useRef(setView);
  useEffect(() => {
    setViewRef.current = setView;
  });
  useEffect(() => {
    let last = editor.place();
    let timer = 0;
    const keep = () => {
      timer = 0;
      const next = editor.place();
      if (next === last) return;
      if (next && last && (["x", "y", "width", "height"] as const).every((k) => next[k] === last![k])) return;
      last = next;
      setViewRef.current(next ?? undefined);
    };
    const stop = editor.subscribe(() => {
      clearTimeout(timer);
      timer = window.setTimeout(keep, VIEW_MS);
    });
    return () => {
      stop();
      if (!timer) return;
      clearTimeout(timer);
      keep(); // se cierra justo después de moverla
    };
  }, [editor]);
  // Para que una IA pueda dibujar en él (MCP)
  useEffect(() => {
    setOpenDrawing({ id: project.id, editor, layers });
    return () => setOpenDrawing(null);
  }, [project.id, editor, layers]);
  useEffect(() => editor.setTool(toolId), [editor, toolId]);
  // Después de setTool: al cambiar, la pluma termina su curva con sus propios ajustes
  useEffect(() => editor.setStyle(style), [editor, style]);

  const keys = useShortcutKeys();
  const items = toolIds.map((id) => ({
    ...TOOL_ITEMS[id],
    shortcut: keys[id],
    tool: () => (id === "color" ? setColorOpen((open) => !open) : setToolId(id)),
  }));

  // Grosor (o tamaño de letra) sin abrir los ajustes. A saltos: de 40 a 41 no se nota
  const changeSize = (direction: 1 | -1) => {
    if (!toolId) return;
    const key = toolId === "text" ? "fontSize" : "size";
    if (!setups[toolId]?.keys.includes(key)) return;
    const max = project.mode === "pixel-art" ? PIXEL_MAX_SIZE : key === "size" ? 100 : 300;
    const min = key === "size" ? 1 : 8;
    const step = Math.max(1, Math.round(style[key] * 0.1));
    const next = Math.min(max, Math.max(min, style[key] + direction * step));
    changeSettings(toolId, { ...settings[toolId], [key]: next });
    notify(`${key === "size" ? "Grosor" : "Letra"}: ${next}`);
  };

  // ---------- Copiar y pegar ----------
  const chosen = objects ?? pixels;
  // ---------- Lazo con el botón derecho ----------
  /** Al editor ya, y no en el efecto: la pulsación que viene detrás es para ella */
  const switchNow = (next: ActiveTool) => {
    editor.setTool(next.current);
    editor.setStyle(styleFor(next.current ?? "pencil"));
    setTool(next);
  };
  const giveBack = () => {
    if (lender) switchNow(lender);
    setLender(null);
  };
  const onPress = (e: EditorPointer, right: boolean) => {
    if (right) {
      if (toolId === "lasso") return;
      setLender(tool);
      switchNow({ current: "lasso", previous: toolId });
    } else if (!e.shift && !editor.holds(e)) giveBack(); // fuera de lo elegido: a seguir dibujando
  };
  const giveBackIfEmpty = () => {
    if (!(objects ? objects.state().bounds : pixels?.bounds())) giveBack();
  };

  /** Lo pegado queda elegido: hace falta tener Seleccionar */
  const switchToSelect = () => {
    if (toolId === "select" || toolId === "lasso") return;
    editor.setTool("select"); // ya, y no en el efecto: al cambiar se suelta lo elegido
    setToolId("select");
  };
  const copy = () => {
    const next = chosen?.copy();
    if (!next) return false;
    setClip(next);
    notify("Copiado");
    return true;
  };
  const cut = () => {
    if (copy()) chosen?.remove();
  };
  const [pasting, runPaste] = useBusy();
  /** De uno en uno: si tarda, avisa, y volver a pulsar no lo pega otra vez */
  const paste = (read: () => Promise<External | null>) =>
    runPaste(async () => {
      const text = "Pegando…";
      const slow = setTimeout(() => notify(text, 60_000), 300);
      try {
        await pasteContent(await read());
      } finally {
        clearTimeout(slow);
        setNotice((current) => (current === text ? null : current));
      }
    });
  /** content = lo que tiene el portapapeles del sistema */
  const pasteContent = async (content: External | null) => {
    const reason = layers.blocked();
    if (reason) return notify(reason);
    const clip = getClip();
    // Lo copiado aquí se pega tal cual (editable), no como foto
    if (clip && (!content || (await isOwnCopy(content)))) {
      switchToSelect();
      if (chosen?.paste(clip)) return;
    }
    if (!content) {
      return notify(clip ? "Lo copiado es de otro tipo de dibujo" : "No hay nada que se pueda pegar");
    }
    try {
      if (objects) {
        const image = content.kind === "image" ? await readImage(content.blob) : null;
        switchToSelect();
        if (image) objects.addImage(image);
        else if (content.kind === "text") {
          objects.addText(content.text, { ...setups.text!.initial, ...settings.text, color });
        }
      } else if (pixels) {
        const cells = content.kind === "image"
          ? await imageToCells(content.blob, sheetSize(project))
          : await textToCells(content.text, color);
        switchToSelect();
        pixels.paste({ kind: "pixels", cells });
      }
    } catch {
      notify("Esa imagen no se puede leer");
    }
  };
  /** Desde Importar. Falla si alguna no se puede leer */
  const importImage = async (file: File, { ownLayer, original, cellsWide }: ImageImport) => {
    // Antes de crear la capa: si la imagen está rota no se queda una vacía
    const image = objects ? await readImage(file) : null;
    const cells = pixels ? await imageToCells(file, sheetSize(project), cellsWide) : null;
    if (ownLayer) layers.add(file.name.replace(/\.[^.]+$/, ""));
    const reason = layers.blocked();
    if (reason) throw new Error(reason);
    switchToSelect();
    if (image) objects?.addImage(image, { original });
    if (cells) pixels?.paste({ kind: "pixels", cells });
  };
  // ---------- Mis piezas ----------
  const keepPiece = async () => {
    const clip = chosen?.copy();
    if (!clip) return notify("Elige antes lo que quieres guardar");
    try {
      const name = await savePiece({ clip, background: layers.state().background });
      setPanelOpen(false);
      setPiecesOpen(true); // ahí se le cambia el nombre
      notify(`Guardada: ${name}`);
    } catch {
      notify("No se pudo guardar la pieza");
    }
  };
  const putPiece = ({ clip }: PieceMaterial) => {
    const reason = layers.blocked();
    if (reason) return notify(reason);
    switchToSelect();
    chosen?.paste(clip, { center: true });
  };
  /** Con el botón no llega el evento "paste": hay que pedir permiso para leer */
  const pasteFromButton = () => paste(readSystem);

  // Ctrl+V. Con el evento, y no como atajo, el navegador da lo copiado sin pedir permiso
  useEffect(() => {
    const isBusy = (e: Event) => isTyping(e.target) || document.querySelector("dialog[open]");
    const onPaste = (e: ClipboardEvent) => {
      if (isBusy(e) || !e.clipboardData) return;
      e.preventDefault();
      const content = readTransfer(e.clipboardData);
      void paste(async () => content);
    };
    window.addEventListener("paste", onPaste);
    // Copiar un texto de un campo también cambia el portapapeles
    window.addEventListener("copy", forgetSystemCopy);
    window.addEventListener("blur", forgetSystemCopy);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("copy", forgetSystemCopy);
      window.removeEventListener("blur", forgetSystemCopy);
    };
  });
  const selectAll = () => {
    switchToSelect();
    chosen?.selectAll();
  };

  useShortcuts([
    ...items,
    ...(
      [
        ["thicker", () => changeSize(1)],
        ["thinner", () => changeSize(-1)],
        ["selectAll", selectAll],
        ["copy", copy],
        ["cut", cut],
        ["duplicate", () => chosen?.duplicate()],
        ["group", () => objects?.group()],
        ["ungroup", () => objects?.ungroup()],
      ] as const
    ).map(([id, tool]) => ({ shortcut: keys[id], title: ACTIONS[id].title, tool, icon: "" })),
  ]);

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
    if (files?.picking) return setFiles({ ...files, picking: false });
    if (cropping) return setCropping(false);
    if (colorOpen) return setColorOpen(false);
    if (panelOpen) return setPanelOpen(false);
    if (piecesOpen) return setPiecesOpen(false);
    if (editor.cancel()) return giveBackIfEmpty();
    if (toolId) setToolId(null);
    else onOpenMenu();
  });

  return (
    // --ruler: lo que bajan los botones de arriba para no quedar sobre la regla
    // --layers: lo que ocupa el panel de capas a la derecha
    <div
      className="contents"
      style={
        {
          "--ruler": `${ruler ? RULER_SIZE : 0}px`,
          "--layers": layersOpen ? `${layersSize.size.width + 8}px` : "0px",
        } as CSSProperties
      }
    >
      <Header
        onNotice={notify}
        editor={editor}
        layers={layers}
        layersOn={layersOpen}
        onToggleLayers={toggleLayers}
        onToggleToolPanel={() => {
          setPiecesOpen(false);
          setPanelOpen((open) => !open);
        }}
        piecesOn={piecesOpen}
        onTogglePieces={() => {
          setPanelOpen(false);
          setPiecesOpen((open) => !open);
        }}
        gridOn={grid}
        onToggleGrid={() => setGuides({ grid: !grid, ruler })}
        rulerOn={ruler}
        onToggleRuler={() => setGuides({ grid, ruler: !ruler })}
        onImport={() => setFiles({ kind: "import" })}
        onExport={() => setFiles({ kind: "export", clip: chosen?.copy() ?? null })}
      />
      <Dialog
        open={files !== null && !files.picking}
        onClose={() => setFiles((f) => (f?.picking ? f : null))}
        title={files?.kind === "import" ? "Importar" : "Exportar"}
        className="m-auto bg-transparent text-fg backdrop:bg-abyss/10 w-[min(38rem,calc(100vw-2rem))]"
      >
        {files?.kind === "export" && (
          <ExportPanel
            project={project}
            clip={files.clip ?? null}
            zone={files.zone ?? null}
            onPickZone={() => setFiles({ ...files, picking: true })}
          />
        )}
        {files?.kind === "import" && (
          <ImportPanel
            project={project}
            layers={layers}
            onImage={importImage}
            onDone={(message) => {
              setFiles(null);
              notify(message);
            }}
          />
        )}
      </Dialog>
      <main>
        <DrawingSurface
          project={project}
          editor={editor}
          textRequest={textRequest}
          onTextDone={() => setTextRequest(null)}
          onPress={onPress}
          onRelease={giveBackIfEmpty}
          onGraphicsFail={() =>
            notify("La gráfica ha fallado: ahora pinta el procesador. Tu dibujo está bien.", LONG_NOTICE_MS)
          }
          grid={grid}
          ruler={ruler}
        />
        {files?.picking && (
          <ZonePicker
            editor={editor}
            sheet={sheetSize(project)}
            wholeCells={project.mode === "pixel-art"}
            hint="Arrastra sobre lo que quieres exportar"
            onPick={(zone) => setFiles({ ...files, zone, picking: false })}
          />
        )}
        {cropping && objects && (
          <ZonePicker
            editor={editor}
            sheet={null} // una imagen puede salirse de la hoja
            wholeCells={false}
            hint="Arrastra sobre la parte de la imagen que se queda"
            onPick={(zone) => {
              objects.crop(zone);
              setCropping(false);
            }}
          />
        )}
        {(toolId === "select" || toolId === "lasso") && !files?.picking && !cropping && (
          <SelectionBar
            editor={editor}
            objects={objects}
            pixels={pixels}
            onCopy={copy}
            onSavePiece={() => void keepPiece()}
            onRemove={() => {
              chosen?.remove();
              giveBackIfEmpty();
            }}
          />
        )}
        {layersOpen && (
          <LayersPanel
            editor={editor}
            layers={layers}
            panelSize={layersSize}
            onClose={toggleLayers}
          />
        )}
        {colorOpen && (
          <DrawingColorPicker
            project={project}
            editor={editor}
            chosen={chosen}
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
              <ObjectPanel
                editor={editor}
                objects={objects}
                keepRatio={style.keepRatio}
                textLook={{ ...setups.text!.initial, ...settings.text }}
                onCopy={copy}
                onPaste={() => void pasteFromButton()}
                pasting={pasting}
                onCrop={() => setCropping(true)}
              />
            )}
            {pixels && (toolId === "select" || toolId === "lasso") && (
              <PixelPanel
                editor={editor}
                pixels={pixels}
                color={color}
                onCopy={copy}
                onPaste={() => void pasteFromButton()}
                pasting={pasting}
              />
            )}
            <ToolPanel
              toolId={toolId}
              setup={toolId && setups[toolId]}
              style={style}
              mode={project.mode}
              onChange={(next) => toolId && changeSettings(toolId, next)}
              onFitView={() => editor.fitView()}
            />
          </SidePanel>
        )}
        {piecesOpen && (
          <SidePanel title="Mis piezas" closeKey={shortcutLabel(keys.pieces)} onClose={() => setPiecesOpen(false)}>
            <PiecesPanel mode={project.mode} onPut={putPiece} onKeep={keepPiece} />
          </SidePanel>
        )}
        {suggestion && (
          <FormSuggestionBar suggestion={suggestion} onClose={() => editor.cancel()} />
        )}
        {canReadHandwriting && objects && toolId && setups[toolId]?.keys.includes("writing") && style.writing === "ask" && (
          <WritingBar objects={objects} look={{ ...setups.text!.initial, ...settings.text }} raised={suggestion !== null} />
        )}
        <TabletDialog enabled={toolId !== null && (setups[toolId]?.keys.includes("smoothing") ?? false)} />
        {notice && (
          <p
            role="status"
            // Por encima de la barra de formas, si está
            className="dialog-box [--px-corner:3px] [--px-border:2px] fixed! bottom-36 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 text-sm text-ice pointer-events-none"
          >
            {notice}
          </p>
        )}
        <Menu
          items={items}
          currentOption={toolId ? TOOL_ITEMS[toolId].title : ""}
          pathSpray="/svg/tools.svg"
          direction="horizontal-down"
          className="fixed bottom-2 left-1/2 -translate-x-1/2 gap-3 text-ice flex flex-row opacity-40 hover:opacity-100 "
        />
      </main>
    </div>
  );
}
