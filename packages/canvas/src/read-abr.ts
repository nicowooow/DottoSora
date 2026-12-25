// Lee pinceles de Photoshop (.abr) y la imagen de un .psd.
// De cada pincel solo se coge su punta y la separación: el resto de su dinámica
// (dispersión, texturas...) es de Photoshop.

/** alpha: ancho × alto, 0 = nada y 255 = pinta del todo */
export type TipImage = {
  name: string;
  width: number;
  height: number;
  alpha: Uint8Array;
  /** Partes del grosor. Sin valor = el archivo no lo dice */
  spacing?: number;
};

const MAX_SIDE = 10_000;

const tagAt = (view: DataView, at: number) =>
  at + 4 <= view.byteLength
    ? String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3))
    : "";

function utf16(view: DataView, at: number, length: number) {
  let text = "";
  for (let i = 0; i < length && at + i * 2 + 2 <= view.byteLength; i++) {
    const code = view.getUint16(at + i * 2);
    if (code) text += String.fromCharCode(code);
  }
  return text;
}

/** PackBits: la compresión de Photoshop, fila a fila */
function unpackRow(view: DataView, at: number, length: number, out: Uint8Array, to: number, size: number) {
  const end = at + length, last = to + size;
  while (at < end && to < last) {
    const n = view.getInt8(at++);
    if (n >= 0) {
      for (let i = 0; i <= n && to < last && at < end; i++) out[to++] = view.getUint8(at++);
    } else if (n !== -128) {
      const value = view.getUint8(at++);
      for (let i = 0; i < 1 - n && to < last; i++) out[to++] = value;
    }
  }
}

/** De 16 bits por punto se queda con los 8 que más cuentan */
const toBytes = (data: Uint8Array, depth: number) =>
  depth === 8 ? data : data.filter((_, i) => i % 2 === 0);

/**
 * La imagen que empieza en at: límites, profundidad y compresión. null = ahí no
 * hay ninguna (los tamaños no cuadran).
 */
function readSample(view: DataView, at: number, end: number) {
  if (at + 19 > end) return null;
  const top = view.getInt32(at), left = view.getInt32(at + 4);
  const height = view.getInt32(at + 8) - top, width = view.getInt32(at + 12) - left;
  const depth = view.getInt16(at + 16), compression = view.getUint8(at + 18);
  if (width < 1 || height < 1 || width > MAX_SIDE || height > MAX_SIDE) return null;
  if ((depth !== 8 && depth !== 16) || compression > 1) return null;
  const row = (width * depth) / 8;
  const data = new Uint8Array(row * height);
  let from = at + 19;
  if (compression === 0) {
    if (from + data.length > end) return null;
    data.set(new Uint8Array(view.buffer, view.byteOffset + from, data.length));
  } else {
    const lengths = from;
    from += height * 2;
    if (from > end) return null;
    let total = 0;
    for (let y = 0; y < height; y++) total += view.getUint16(lengths + y * 2);
    if (total < height * 2 || from + total > end) return null;
    for (let y = 0; y < height; y++) {
      const length = view.getUint16(lengths + y * 2);
      unpackRow(view, from, length, data, y * row, row);
      from += length;
    }
  }
  return { width, height, alpha: toBytes(data, depth) };
}

export function readAbr(buffer: ArrayBuffer): TipImage[] {
  const view = new DataView(buffer);
  if (view.byteLength < 4) return [];
  const version = view.getInt16(0);
  if (version === 1 || version === 2) return readOldAbr(view, version);
  return version >= 6 && version <= 12 ? readNewAbr(view) : [];
}

/** Photoshop 6 y anteriores: los pinceles van uno detrás de otro */
function readOldAbr(view: DataView, version: number): TipImage[] {
  const tips: TipImage[] = [];
  const count = view.getInt16(2);
  let at = 4;
  for (let i = 0; i < count && at + 6 <= view.byteLength; i++) {
    const type = view.getInt16(at);
    const start = at + 6, end = Math.min(view.byteLength, start + view.getUint32(at + 2));
    at = end;
    if (type !== 2 || end - start < 30) continue; // 1 = redondo, sin imagen
    let from = start + 4;
    const spacing = view.getInt16(from) / 100;
    from += 2;
    let name = "";
    if (version === 2) {
      const length = view.getUint32(from);
      name = utf16(view, from + 4, length);
      from += 4 + length * 2;
    }
    const sample = readSample(view, from + 1 + 8, end); // antialias y límites cortos
    if (sample) tips.push({ name, spacing, ...sample });
  }
  return tips;
}

/** Photoshop 7 en adelante: secciones; "samp" son las imágenes y "desc", sus ajustes */
function readNewAbr(view: DataView): TipImage[] {
  const tips: (TipImage & { id: string })[] = [];
  let details = new Map<string, { name: string; spacing?: number }>();
  let at = 4;
  while (at + 12 <= view.byteLength && tagAt(view, at) === "8BIM") {
    const key = tagAt(view, at + 4), length = view.getUint32(at + 8);
    const start = at + 12, end = Math.min(view.byteLength, start + length);
    if (key === "samp") {
      let from = start;
      while (from + 4 < end) {
        const size = view.getUint32(from);
        const first = from + 4, last = Math.min(end, first + size);
        if (size === 0) break;
        let id = "";
        const idLength = view.getUint8(first);
        for (let i = 1; i <= idLength && first + i < last; i++) id += String.fromCharCode(view.getUint8(first + i));
        // Lo que hay antes de la imagen cambia con la versión: se busca dónde cuadra
        const known = [47, 301].map((skip) => first + skip);
        const others = Array.from({ length: 600 }, (_, i) => first + 1 + idLength + i);
        for (const candidate of [...known, ...others]) {
          const sample = readSample(view, candidate, last);
          if (!sample) continue;
          tips.push({ id, name: "", ...sample });
          break;
        }
        from = first + Math.ceil(size / 4) * 4;
      }
    } else if (key === "desc") {
      details = readDetails(view, start, end);
    }
    at = start + Math.ceil(length / 4) * 4;
    // Algunos archivos no rellenan hasta múltiplo de 4
    if (tagAt(view, at) !== "8BIM") at = start + length;
  }
  return tips.map(({ id, ...tip }) => ({ ...tip, ...details.get(id) }));
}

/** Nombre y separación de cada pincel. Se buscan sus etiquetas, sin leer el resto */
function readDetails(view: DataView, start: number, end: number) {
  const details = new Map<string, { name: string; spacing?: number }>();
  const text = (at: number) =>
    tagAt(view, at) === "TEXT" ? utf16(view, at + 8, view.getUint32(at + 4)) : null;
  let name = "";
  let spacing: number | undefined;
  for (let at = start; at + 12 < end; at++) {
    const tag = tagAt(view, at);
    if (tag === "Nm  ") {
      name = text(at + 4) ?? name;
    } else if (tag === "Spcn" && tagAt(view, at + 4) === "UntF") {
      spacing = view.getFloat64(at + 12) / 100;
    } else if (tag === "samp" && tagAt(view, at + 4) === "ledD" && tagAt(view, at + 7) === "Data") {
      const id = text(at + 11);
      if (id) details.set(id, { name, spacing });
      spacing = undefined;
    }
  }
  return details;
}

/** La imagen ya unida que lleva todo .psd, en RGBA. null = no se puede leer */
export function readPsd(buffer: ArrayBuffer): { width: number; height: number; rgba: Uint8ClampedArray<ArrayBuffer> } | null {
  const view = new DataView(buffer);
  if (tagAt(view, 0) !== "8BPS" || view.byteLength < 40) return null;
  const big = view.getInt16(4) === 2; // .psb
  const channels = view.getInt16(12), height = view.getUint32(14), width = view.getUint32(18);
  const depth = view.getInt16(22), mode = view.getInt16(24);
  // 1 = grises, 3 = RGB
  if ((mode !== 1 && mode !== 3) || (depth !== 8 && depth !== 16)) return null;
  if (width < 1 || height < 1 || width > MAX_SIDE || height > MAX_SIDE) return null;
  let at = 26;
  at += 4 + view.getUint32(at); // colores
  at += 4 + view.getUint32(at); // recursos
  at += big ? 8 + Number(view.getBigUint64(at)) : 4 + view.getUint32(at); // capas
  if (at + 2 > view.byteLength) return null;
  const compression = view.getInt16(at);
  at += 2;
  if (compression > 1) return null;
  const row = (width * depth) / 8, rows = height * channels, lengthSize = big ? 4 : 2;
  const data = new Uint8Array(row * rows);
  if (compression === 0) {
    data.set(new Uint8Array(buffer, at, Math.min(data.length, view.byteLength - at)));
  } else {
    let from = at + rows * lengthSize;
    for (let y = 0; y < rows; y++) {
      const length = big ? view.getUint32(at + y * 4) : view.getUint16(at + y * 2);
      if (from + length > view.byteLength) return null;
      unpackRow(view, from, length, data, y * row, row);
      from += length;
    }
  }
  const plain = toBytes(data, depth), size = width * height;
  const colors = mode === 1 ? 1 : 3;
  const rgba = new Uint8ClampedArray(size * 4);
  for (let i = 0; i < size; i++) {
    for (let c = 0; c < 3; c++) rgba[i * 4 + c] = plain[Math.min(c, colors - 1) * size + i];
    rgba[i * 4 + 3] = channels > colors ? plain[colors * size + i] : 255;
  }
  return { width, height, rgba };
}
