// Da a las herramientas del MCP el proyecto abierto. No pinta nada.
import { useEffect } from "react";
import { useProject } from "@/context/project-context";
import { setApp } from "@/mcp/app";

export default function McpHost() {
  const { project, unsaved, openProject, save, saveName } = useProject();
  useEffect(() => setApp({ project, unsaved, openProject, save, saveName }));
  return null;
}
