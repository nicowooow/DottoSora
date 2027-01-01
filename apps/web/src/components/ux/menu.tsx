import type { ItemsMenu } from "@components/types/items-menu";
import { ItemPill } from "@components/ui/item-pill";

type MenuProps = {
  items: ItemsMenu[];
  /** Sprite de donde salen los iconos, ej. "/svg/actions.svg" o "/svg/tools.svg" */
  pathSpray: string;
  /** "horizontal" = en fila (flex-row) · "vertical" = en columna (flex-col) */
  direction?:
    | "horizontal-up"
    | "horizontal-down"
    | "vertical-left"
    | "vertical-right";
  /**
   * Clases de Tailwind del contenedor: posición, separación, color...
   * Ej: "fixed top-0 right-2 gap-3 text-ice"
   * Si la pasas, reemplaza a la de por defecto ("gap-3 text-ice").
   */
  className?: string;
  currentOption?: string;
};

// Menú genérico de iconos: sirve para la barra de acciones (horizontal)
// y para la de herramientas (vertical). Solo cambia la dirección y las clases.
export default function Menu({
  items,
  pathSpray,
  direction = "horizontal-up",
  className = "gap-3 text-ice",
  currentOption,
}: MenuProps) {
  return (
    <section className={` ${className}`}>
      {items.map((item) => (
        <ItemPill
          className={`${currentOption == item.title || item.active ? "active" : ""} ${item.alert ? "alert" : ""}`}
          key={item.icon}
          item={item}
          pathSpray={pathSpray}
          positionMenu={direction}
        />
      ))}
    </section>
  );
}
