import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@styles/global.css";
import App from "./app";
import { ColorProvider } from "./context/color-context";
import { ProjectProvider } from "./context/project-context";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ColorProvider>
      <ProjectProvider>
        <App />
      </ProjectProvider>
    </ColorProvider>
  </StrictMode>,
);
