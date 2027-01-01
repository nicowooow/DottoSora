import "@styles/items-pill.css";
import UseSvg from "@components/ui/use-svg";
import { shortcutLabel } from "@/settings/shortcuts";
import type { ItemsMenu } from "../types/items-menu";

type ItemPillProps = {
  item: ItemsMenu;
  positionMenu:
    | "horizontal-up"
    | "horizontal-down"
    | "vertical-left"
    | "vertical-right";
  /** Sprite donde está el icono, ej. "/svg/actions.svg" */
  pathSpray: string;
  className?: string;
};

// Un botón del menú: icono + acción al hacer clic.
// Es un <button> (no un <div>) para que funcione con teclado (Tab + Enter)
// y los lectores de pantalla lo anuncien como botón.
export const ItemPill = ({
  item,
  pathSpray,
  positionMenu,
  className,
}: ItemPillProps) => {
  return (
    <div id={`pill-${item.icon}`} className={className}>
      <button
        type="button"
        onClick={item.tool}
        title={item.title}
        aria-label={item.title}
        aria-busy={item.busy}
        className=" p-1 rounded-full cursor-pointer opacity-80  size-10 flex items-center justify-center parent-clic-btn"
      >
        <UseSvg
          icon={item.icon}
          titleSvg={item.title}
          pathSpray={pathSpray}
          className="size-6 clic-btn"
        />
        <span className={`shortcut ${positionMenu} text-sm`}>
          {shortcutLabel(item.shortcut)}
        </span>
      </button>
    </div>
  );
};
