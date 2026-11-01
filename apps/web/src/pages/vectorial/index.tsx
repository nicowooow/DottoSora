import Header from "@components/header";
import type { ItemsMenu } from "@components/interface/items-menu";
import VerticalMenu from "@components/vertical-menu";
import Layout from "@layouts/layout";

export default function Vectorial() {
  const lasso = () => {};
  const items: ItemsMenu[] = [
    { action: lasso, icon: "lasso", title: "lazo", shortcut: "0" },
    { action: lasso, icon: "hand", title: "move", shortcut: "0" },
    { action: lasso, icon: "pencil", title: "lapiz", shortcut: "0" },
    { action: lasso, icon: "pen", title: "boligrafo", shortcut: "0" },
    { action: lasso, icon: "brush", title: "pincel", shortcut: "0" },
    { action: lasso, icon: "highlighter", title: "resaltador", shortcut: "0" },
    { action: lasso, icon: "eraser", title: "borrador", shortcut: "0" },
    { action: lasso, icon: "pen-tool", title: "pluma", shortcut: "0" },
    { action: lasso, icon: "spline", title: "editar nodos", shortcut: "0" },
    { action: lasso, icon: "pipette", title: "cuentagotas", shortcut: "0" },
    { action: lasso, icon: "palette", title: "paleta", shortcut: "c" },
    { action: lasso, icon: "minus", title: "línea", shortcut: "0" },
    { action: lasso, icon: "square", title: "cuadrilatero", shortcut: "0" },
    { action: lasso, icon: "circle", title: "circulo", shortcut: "0" },
    { action: lasso, icon: "type", title: "texto", shortcut: "T" },
  ];
  return (
    <Layout>
      <Header />
      <main>
        <section>
          <VerticalMenu items={items} />
        </section>
      </main>
    </Layout>
  );
}
