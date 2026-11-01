import "@styles/items-pill.css";
import UseSvg from "@components/use-svg";
import type { ItemsMenu } from "./interface/items-menu";

type ItemPillProps = {
  item: ItemsMenu;
  /** Sprite donde está el icono, ej. "/svg/actions.svg" */
  pathSpray: string;
};

// Un botón del menú: icono + acción al hacer clic.
// Es un <button> (no un <div>) para que funcione con teclado (Tab + Enter)
// y los lectores de pantalla lo anuncien como botón.
export const ItemPill = ({ item, pathSpray }: ItemPillProps) => {
  return (
    <div id={`pill-${item.icon}`}>
      <button
        type="button"
        onClick={item.action}
        title={item.title}
        aria-label={item.title}
        className=" p-1 rounded-full cursor-pointer opacity-80  size-10 flex items-center justify-center parent-clic-btn"
      >
        <UseSvg
          icon={item.icon}
          titleSvg={item.title}
          pathSpray={pathSpray}
          className="size-6 absolute top-1.5 left-1.5 clic-btn"
        />
        <span className="absolute bottom-1 right-1 text-sm">
          {item.shortcut}
        </span>
      </button>
    </div>
  );
};
