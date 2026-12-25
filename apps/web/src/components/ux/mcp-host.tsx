// Da a las herramientas del MCP el proyecto abierto. No pinta nada.
import { useEffect } from "react";
import { useProject } from "@/context/project-context";
import { setApp } from "@/mcp/app";

export default function McpHost() {
  const { project, unsaved, openProject, save } = useProject();
  useEffect(() => setApp({ project, unsaved, openProject, save }));
  return null;
}
