// Historial deshacer/rehacer genérico.
//
// Guarda "fotos" (snapshots) del estado del dibujo. Sirve para los 3 motores:
//   canvas → lista de trazos · vector → lista de formas · pixel → la cuadrícula
//
// Importante: el estado debe tratarse como INMUTABLE (crear uno nuevo en cada
// cambio, no modificar el anterior). Si no, todas las fotos serían el mismo objeto.

export type History<T> = {
  /** Estado actual */
  present: () => T;
  /** Guarda un estado nuevo (borra lo que hubiera para "rehacer") */
  push: (state: T) => void;
  undo: () => T;
  redo: () => T;
  canUndo: () => boolean;
  canRedo: () => boolean;
};

export function createHistory<T>(initial: T, limit = 100): History<T> {
  let past: T[] = [];
  let present = initial;
  let future: T[] = [];

  return {
    present: () => present,

    push(state) {
      past = [...past, present].slice(-limit); // máximo `limit` pasos guardados
      present = state;
      future = [];
    },

    undo() {
      const previous = past.at(-1);
      if (previous === undefined) return present;
      past = past.slice(0, -1);
      future = [present, ...future];
      present = previous;
      return present;
    },

    redo() {
      const [next, ...rest] = future;
      if (next === undefined) return present;
      past = [...past, present];
      future = rest;
      present = next;
      return present;
    },

    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  };
}
