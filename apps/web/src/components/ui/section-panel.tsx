import type { ReactNode } from "react";

/** Bloque con título pequeño, separado del anterior por una línea */
export function SectionPanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 pt-4 border-t-2 border-deep first:border-t-0 first:pt-0">
      <h3 className="font-silk text-xs text-muted">{title}</h3>
      {children}
    </section>
  );
}
