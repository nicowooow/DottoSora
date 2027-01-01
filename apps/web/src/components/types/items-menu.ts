export type ItemsMenu = {
  icon: string;
  title: string;
  // sin parámetros: se llama tanto al hacer clic como al pulsar su atajo
  tool: () => void;
  shortcut: string | null;
  /** Encendido: para los que se activan y desactivan (cuadrícula, regla) */
  active?: boolean;
  /** Pide atención: dibujo sin guardar */
  alert?: boolean;
  /** Trabajando: ver useBusy */
  busy?: boolean;
};
