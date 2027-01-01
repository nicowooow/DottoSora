import type { ComponentType } from "react";
import { usePathname } from "@router/router";
import McpHost from "@components/ux/mcp-host";
import ScreenCapture from "@components/ux/screen-capture";
import SendToAppDialog from "@components/ux/send-to-app-dialog";
import UnsavedDialog from "@components/ux/unsaved-dialog";
import Home from "@pages/home/index";
import Canvas from "@pages/canvas/index";
import Vectorial from "@pages/vectorial/index";
import PixelArt from "@pages/pixel-art/index";

const routes: Record<string, ComponentType> = {
  "/": Home,
  "/canvas": Canvas,
  "/vectorial": Vectorial,
  "/pixel-art": PixelArt,
};

export default function App() {
  // Ignora la barra final: /canvas/ === /canvas
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const Page = routes[pathname] ?? Home;
  return (
    <>
      <Page />
      <McpHost />
      <UnsavedDialog />
      <SendToAppDialog />
      <ScreenCapture />
    </>
  );
}
