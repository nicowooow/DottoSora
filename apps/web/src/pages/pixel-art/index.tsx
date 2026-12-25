import DrawingPage from "@components/ux/drawing-page";
import type { ToolId } from "@/drawing/tool-items";

const TOOLS: ToolId[] = [
  "select", "lasso", "hand", "pencil", "eraser", "shade", "fill", "eyedropper", "color",
  "line", "rect", "ellipse",
];

export default function PixelArt() {
  return <DrawingPage mode="pixel-art" toolIds={TOOLS} />;
}
