// Recortar una imagen sin perder lo que se quita: el elemento recuerda qué parte se ve.
import { boundsOf, rotatePoint, type Rect } from "@dottosora/core";
import { centerOf, type ImageElement } from "./elements";

const WHOLE: Rect = { x: 0, y: 0, width: 1, height: 1 };

/** Le cambia la caja, que está girada con él: el centro gira alrededor del de antes */
function withBox(el: ImageElement, box: Rect, crop: Rect | undefined): ImageElement {
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const center = rotatePoint(middle, centerOf(el), el.rotation ?? 0);
  return {
    ...el,
    x: center.x - box.width / 2,
    y: center.y - box.height / 2,
    width: box.width,
    height: box.height,
    crop,
  };
}

/** Dónde caería la imagen entera, sin contar el giro */
export function wholeBox(el: ImageElement): Rect {
  const crop = el.crop ?? WHOLE;
  const width = el.width / crop.width, height = el.height / crop.height;
  const left = el.flipX ? 1 - crop.x - crop.width : crop.x;
  const top = el.flipY ? 1 - crop.y - crop.height : crop.y;
  return { x: el.x - left * width, y: el.y - top * height, width, height };
}

/** Deja solo lo que cae en la zona del dibujo. null = queda fuera */
export function cropImage(el: ImageElement, zone: Rect): ImageElement | null {
  const center = centerOf(el);
  const flat = boundsOf(
    [zone.x, zone.x + zone.width].flatMap((x) =>
      [zone.y, zone.y + zone.height].map((y) => rotatePoint({ x, y }, center, -(el.rotation ?? 0))),
    ),
  )!;
  const x = Math.max(el.x, flat.x), y = Math.max(el.y, flat.y);
  const width = Math.min(el.x + el.width, flat.x + flat.width) - x;
  const height = Math.min(el.y + el.height, flat.y + flat.height) - y;
  if (width <= 0 || height <= 0) return null;
  const whole = wholeBox(el);
  const crop = {
    x: (x - whole.x) / whole.width,
    y: (y - whole.y) / whole.height,
    width: width / whole.width,
    height: height / whole.height,
  };
  if (el.flipX) crop.x = 1 - crop.x - crop.width;
  if (el.flipY) crop.y = 1 - crop.y - crop.height;
  return withBox(el, { x, y, width, height }, crop);
}

export const uncropImage = (el: ImageElement) => withBox(el, wholeBox(el), undefined);
