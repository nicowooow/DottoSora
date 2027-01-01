import { useEffect, useRef } from "react";
import type { ItemsMenu } from "@components/types/items-menu";

// Formato de los atajos (como en los menús): "G", "Shift+L", "Mod+Z", "Mod+Shift+Z"
//   Mod = Ctrl en Windows/Linux y Cmd en Mac

/** "+" vale como "=": en el teclado español Ctrl y + están sin Shift */
const sameKey = (pressed: string, key: string) =>
  pressed === key || (key === "=" && pressed === "+") || (key === "espacio" && pressed === " ");

/** Ctrl+Shift+5 llega como "%": el número que hay en esa tecla. Sin Ctrl se deja el símbolo */
export const shiftedDigit = (e: KeyboardEvent) =>
  e.shiftKey && (e.ctrlKey || e.metaKey) ? (/^Digit(\d)$/.exec(e.code)?.[1] ?? null) : null;

/** ¿El evento coincide EXACTAMENTE con el atajo? ("L" no salta con Shift+L) */
export const matchShortcut = (e: KeyboardEvent, shortcut: string) => {
  const parts = shortcut.toLowerCase().split("+");
  // la tecla es la última parte; si el atajo es "Mod++", split deja "" al final
  const key = parts.at(-1) || "+";
  const mods = parts.slice(0, -1);

  const wantMod = mods.includes("mod");
  const wantShift = mods.includes("shift");
  const wantAlt = mods.includes("alt");

  return (
    // con Shift, e.key llega en mayúscula: "L"
    (sameKey(e.key.toLowerCase(), key) || shiftedDigit(e) === key) &&
    (e.ctrlKey || e.metaKey) === wantMod &&
    e.shiftKey === wantShift &&
    e.altKey === wantAlt
  );
};

/** Inputs donde no se escribe: con ellos enfocados los atajos siguen valiendo */
const NOT_TEXT = ["range", "radio", "checkbox", "color", "button"];

/** Si estás escribiendo en un input, las letras no deben cambiar de herramienta */
export const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["TEXTAREA", "SELECT"].includes(target.tagName) ||
    (target instanceof HTMLInputElement && !NOT_TEXT.includes(target.type)));

/** Busca la herramienta del atajo pulsado y la ejecuta. Devuelve si encontró una */
export const selectShortcut = (e: KeyboardEvent, itemList: ItemsMenu[]) => {
  if (isTyping(e.target)) return false; // escribiendo
  if (document.querySelector("dialog[open]")) return false; // hay un dialog encima

  const item = itemList.find(
    (item) => item.shortcut && matchShortcut(e, item.shortcut),
  );
  if (!item) return false;

  e.preventDefault(); // que Ctrl+Z, Ctrl+= ... no hagan lo del navegador
  // Mantenida: solo repiten los de Ctrl (deshacer, zoom...), no las herramientas
  if (!e.repeat || e.ctrlKey || e.metaKey) item.tool();
  return true;
};

/**
 * Escucha el teclado mientras el componente está montado y lanza la tool
 * del atajo pulsado. Uso: useShortcuts(items)
 */
export const useShortcuts = (itemList: ItemsMenu[]) => {
  // Guardamos la lista en un ref para que el listener use siempre la última
  // (si las tools cambian con el estado, no se queda con la del primer render)
  const itemsRef = useRef(itemList);
  useEffect(() => {
    itemsRef.current = itemList;
  });

  useEffect(() => {
    // La MISMA función para añadir y quitar: si no, removeEventListener no la
    // encuentra y el listener se queda puesto (y se duplica al volver a la página)
    const onKeyDown = (e: KeyboardEvent) => selectShortcut(e, itemsRef.current);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
};
