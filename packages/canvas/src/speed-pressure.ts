// Presión simulada para el ratón, según la velocidad real de la mano:
// despacio = trazo grueso, rápido = trazo fino.
//
// perfect-freehand trae la suya, pero mira la distancia entre puntos y no el
// tiempo: con un ratón que manda muchos puntos apenas varía.

/**
 * Velocidad (px de pantalla por ms) con el grosor normal. Más baja = varía antes.
 * Es la de escribir a mano: trazos cortos y lentos.
 */
const NORMAL_SPEED = 0.35;
/** Cuánto tarda en cambiar el grosor, en ms. Más alto = más gradual */
const SMOOTH_MS = 40;
/** Diferencia entre lento y rápido. Más alto = se nota más */
const CONTRAST = 2.5;
/** Lo máximo que cambia por px recorrido: sin esto, una pausa deja un bulto */
const MAX_CHANGE_PER_PX = 0.04;

/** 0–1: 1 parado, 0.5 a velocidad normal, cerca de 0 muy rápido */
const pressureFromSpeed = (speed: number) =>
  1 / (1 + (speed / NORMAL_SPEED) ** CONTRAST);

/**
 * Un medidor por trazo: se le pasa cada punto y devuelve su presión.
 * calligraphy (0–1): cuánto manda la dirección en vez de la velocidad.
 * Como con pluma o pincel: al bajar se aprieta (grueso), al subir se suelta (fino).
 */
export function createSpeedPressure(
  x: number,
  y: number,
  time: number,
  calligraphy = 0,
) {
  let last = { x, y, time };
  let speed = NORMAL_SPEED;
  let down = 0; // 1 = bajando, -1 = subiendo
  let pressure = pressureFromSpeed(speed);

  /** penPressure: la de un lápiz de verdad; sin ella se usa la velocidad */
  return (nextX: number, nextY: number, nextTime: number, penPressure?: number) => {
    const elapsed = nextTime - last.time;
    // Dos puntos en el mismo instante: su distancia cuenta en el siguiente
    if (elapsed > 0) {
      const distance = Math.hypot(nextX - last.x, nextY - last.y);
      const blend = 1 - Math.exp(-elapsed / SMOOTH_MS);
      speed += (distance / elapsed - speed) * blend;
      if (distance > 0) down += ((nextY - last.y) / distance - down) * blend;
      const target =
        (penPressure ?? pressureFromSpeed(speed)) * (1 - calligraphy) +
        (0.5 + down / 2) * calligraphy;
      const limit = distance * MAX_CHANGE_PER_PX;
      const change = target - pressure;
      pressure += Math.max(-limit, Math.min(limit, change));
      last = { x: nextX, y: nextY, time: nextTime };
    }
    // 2 decimales bastan y el dibujo guardado ocupa menos
    return Math.round(pressure * 100) / 100;
  };
}
