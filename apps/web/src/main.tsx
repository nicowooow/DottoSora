import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@styles/global.css";
import App from "./app";
import { ColorProvider } from "./context/color-context";
import { ProjectProvider } from "./context/project-context";
import { loadMaterials } from "./materials/library";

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
