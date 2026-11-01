import { Link } from "@router/router";
import Brand from "./brand";
import UseSvg from "./use-svg";
import HorizontalMenu from "./horizontal-menu";
import type { ItemsMenu } from "./interface/items-menu";

export default function Header() {
  const undo = () => {};
  const items: ItemsMenu[] = [
    { action: undo, icon: "undo-2", title: "deshacer", shortcut: "0" },
    { action: undo, icon: "redo-2", title: "rehacer", shortcut: "0" },
    { action: undo, icon: "zoom-in", title: "zoom", shortcut: "0" },
    { action: undo, icon: "zoom-out", title: "zoom", shortcut: "0" },
    { action: undo, icon: "grid-3x3", title: "guía", shortcut: "0" },
    { action: undo, icon: "ruler", title: "regla", shortcut: "0" },
    {
      action: undo,
      icon: "sliders-horizontal",
      title: "deslizador",
      shortcut: "0",
    },
    { action: undo, icon: "settings", title: "ajustes", shortcut: "0" },
    { action: undo, icon: "house", title: "inicio", shortcut: "0" },
  ];
  return (
    <header className="flex flex-row items-center justify-between">
      <div className="w-auto">
        <Link
          href="/"
          aria-label="Volver al inicio"
          className="group flex flex-row items-center"
        >
          <UseSvg
            icon="arrow-back"
            titleSvg="volver"
            pathSpray="/svg/arrows.svg"
            className="text-(--color-ice) size-8 opacity-50 group-hover:opacity-100"
          />
          <Brand size="text-lg" />
        </Link>
      </div>
      <div>
        <HorizontalMenu items={items} />
      </div>
    </header>
  );
}
