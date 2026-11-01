import type { ItemsMenu } from "@components/interface/items-menu";
import { ItemPill } from "@components/item-pill";

type VerticalMenuProps = {
  items: ItemsMenu[];
  /** Sprite de donde salen los iconos. Por defecto, el de herramientas. */
  pathSpray?: string;
};

// Menú en columna (ej. barra lateral de herramientas: lápiz, pincel, borrador...)
export default function VerticalMenu({
  items,
  pathSpray = "/svg/tools.svg",
}: VerticalMenuProps) {
  return (
    <section className="flex flex-col gap-3 text-ice">
      {items.map((item) => (
        <ItemPill key={item.icon} item={item} pathSpray={pathSpray} />
      ))}
    </section>
  );
}
