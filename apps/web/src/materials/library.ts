// El material del usuario, cargado una vez al arrancar y listo para dibujar:
// las puntas en @dottosora/canvas y las fuentes en el navegador.
import { useSyncExternalStore } from "react";
import { registerTip, removeTip } from "@dottosora/canvas";
import { forgetLayouts, TEXT_FONTS } from "@dottosora/tools";
import type { Mode } from "@/project/types";
import { deleteMaterial, listMaterials, saveMaterial } from "@/storage/projects-db";
import { toCanvas } from "./read-files";
import type { FontMaterial, Material, MaterialKind, PieceMaterial } from "./types";

let materials: Material[] = [];
const listeners = new Set<() => void>();
const faces = new Map<string, FontFace>();
const urls = new Map<string, string>();

function setAll(next: Material[]) {
  materials = next;
  listeners.forEach((l) => l());
}

async function prepare(m: Material) {
  if (m.kind === "brush") registerTip(m.id, await toCanvas(m.image));
  if (m.kind === "font" && m.file) {
    const face = new FontFace(m.family, await m.file.arrayBuffer());
    await face.load(); // falla si no es una fuente
    document.fonts.add(face);
    forgetLayouts();
    faces.set(m.id, face);
  }
}

export async function loadMaterials() {
  const stored = await listMaterials();
  // Uno dañado no impide usar los demás
  await Promise.all(stored.map((m) => prepare(m).catch(() => {})));
  setAll(stored);
}

/** Falla si no se puede usar o no cabe */
export async function addMaterial(material: Material) {
  await prepare(material);
  try {
    await saveMaterial(material);
  } catch (error) {
    release(material.id);
    throw error;
  }
  setAll([...materials, material]);
}

export async function changeMaterial(id: string, change: Partial<Pick<Material, "name" | "mode">>) {
  const found = materials.find((m) => m.id === id);
  if (!found) return;
  const next = { ...found, ...change };
  await saveMaterial(next);
  setAll(materials.map((m) => (m.id === id ? next : m)));
}

export async function removeMaterial(id: string) {
  await deleteMaterial(id);
  release(id);
  setAll(materials.filter((m) => m.id !== id));
}

function release(id: string) {
  removeTip(id);
  const face = faces.get(id);
  if (face) document.fonts.delete(face);
  forgetLayouts();
  faces.delete(id);
  const url = urls.get(id);
  if (url) URL.revokeObjectURL(url);
  urls.delete(id);
}

/** Dirección para enseñar su imagen en un <img> */
export function materialUrl({ id, image }: { id: string; image: Blob }) {
  let url = urls.get(id);
  if (!url) urls.set(id, (url = URL.createObjectURL(image)));
  return url;
}

/** Nombre que ninguna otra fuente tiene. Sin comillas: va dentro de ellas en CSS */
export function freeFamily(name: string) {
  const base = name.replace(/["'\\<>;{}]/g, "").trim() || "Fuente";
  const used = new Set([...TEXT_FONTS, ...materials.flatMap((m) => (m.kind === "font" ? [m.family] : []))]);
  let family = base;
  for (let i = 2; used.has(family); i++) family = `${base} ${i}`;
  return family;
}

export const hasInstalledFont = (family: string) =>
  materials.some((m): m is FontMaterial => m.kind === "font" && !m.file && m.family === family);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Una pieza de celdas solo cabe en Pixel Art, y las demás, en Canvas y Vectorial */
const isFor = (m: Material, mode: Mode | undefined) =>
  m.kind === "piece"
    ? (m.clip.kind === "pixels") === (mode === "pixel-art")
    : m.mode === "all" || m.mode === mode;

/** Las letras que ha subido el usuario y valen en ese modo */
export const ownFonts = (mode: Mode) =>
  materials.filter((m): m is FontMaterial => m.kind === "font" && isFor(m, mode));

/** Las piezas que ha guardado y valen en ese modo */
export const ownPieces = (mode: Mode) =>
  materials.filter((m): m is PieceMaterial => m.kind === "piece" && isFor(m, mode));

/** Los de ese tipo que valen en ese modo */
export function useMaterials<K extends MaterialKind>(kind: K, mode: Mode | undefined) {
  const all = useSyncExternalStore(subscribe, () => materials);
  return all.filter(
    (m): m is Extract<Material, { kind: K }> =>
      m.kind === kind && isFor(m, mode),
  );
}
