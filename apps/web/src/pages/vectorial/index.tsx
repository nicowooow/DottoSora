import DrawingPage from "@components/ux/drawing-page";
import type { ToolId } from "@/drawing/tool-items";

const TOOLS: ToolId[] = [
  "select", "lasso", "hand", "pencil", "pen", "brush", "highlighter", "eraser",
  "fill", "bezier", "nodes", "eyedropper", "color", "line", "rect", "ellipse", "polygon", "text",
];

export default function Vectorial() {
  return <DrawingPage mode="vectorial" toolIds={TOOLS} />;
}
