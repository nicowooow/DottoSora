export type ItemsMenu = {
  icon: string;
  title: string;
  // sin parámetros: se llama tanto al hacer clic como al pulsar su atajo
  tool: () => void;
  shortcut: string | null;
};
