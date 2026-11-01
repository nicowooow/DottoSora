import type { ItemsMenu } from "@components/interface/items-menu";
import { ItemPill } from "@components/item-pill";

type HorizontalMenuProps = {
  items: ItemsMenu[];
  /** Sprite de donde salen los iconos. Por defecto, el de acciones. */
  pathSpray?: string;
};

// Menú en fila (ej. deshacer, rehacer, zoom... en el header)
export default function HorizontalMenu({
  items,
  pathSpray = "/svg/actions.svg",
}: HorizontalMenuProps) {
  return (
    <section className="flex flex-row gap-3 text-ice">
      {items.map((item) => (
        <ItemPill key={item.icon} item={item} pathSpray={pathSpray} />
      ))}
    </section>
  );
}
