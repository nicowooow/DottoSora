import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@styles/global.css";
import "./settings/cursors";
import App from "./app";
import { ColorProvider } from "./context/color-context";
import { ProjectProvider } from "./context/project-context";
import { loadMaterials } from "./materials/library";

// Alt sola abre en Windows el menú de la ventana, que se queda con el teclado:
// parecía que la app se bloqueaba. Alt+F4 y los atajos con Alt siguen igual
const ignoreAlt = (e: KeyboardEvent) => {
  if (e.key === "Alt") e.preventDefault();
};
window.addEventListener("keydown", ignoreAlt);
window.addEventListener("keyup", ignoreAlt);

// Antes de pintar nada: un dibujo puede usar sus pinceles y fuentes. Si tarda
// o falla, se entra igual
await Promise.race([
  loadMaterials().catch(() => {}),
  new Promise((resolve) => setTimeout(resolve, 1500)),
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ColorProvider>
      <ProjectProvider>
        <App />
      </ProjectProvider>
    </ColorProvider>
  </StrictMode>,
);
