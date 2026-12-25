import DrawingPage from "@components/ux/drawing-page";
import type { ToolId } from "@/drawing/tool-items";

const TOOLS: ToolId[] = [
  "select", "lasso", "hand", "pencil", "pen", "brush", "highlighter", "eraser",
  "fill", "eyedropper", "color", "line", "rect", "ellipse", "text",
];

export default function Canvas() {
  return <DrawingPage mode="canvas" toolIds={TOOLS} />;
}
