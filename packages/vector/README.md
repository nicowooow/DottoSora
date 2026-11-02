# @dottosora/vector

**Motor del modo Vectorial: formas** (rectángulos, elipses, líneas y paths).

## Vectorial vs. píxeles

Una forma vectorial **no se guarda como píxeles**, sino como **datos**:
*"un rectángulo en x=10, y=20, de 100×50, relleno azul"*.

Por eso se puede mover, escalar o cambiar de color en cualquier momento sin perder calidad. Para dibujarla, se convierte en un camino (path) y se pinta en el `<canvas>`.

```
datos de la forma  →  path SVG ("M 0 0 H 10 V 5 ...")  →  canvas  o  archivo .svg
```

## Qué hay dentro

| Archivo | Qué hace |
|---|---|
| `src/shapes.ts` | El tipo `Shape` y las funciones para dibujarla |
| `src/index.ts` | La "puerta": lo que se puede importar desde fuera |

## Tipos de forma

Todas tienen estilo: `fill` (relleno), `stroke` (color del borde) y `strokeWidth` (grosor del borde).
Usa `null` en `fill` o `stroke` para dejarlo sin relleno o sin borde.

| `type` | Datos |
|---|---|
| `"rect"` | `x, y, width, height` |
| `"ellipse"` | `cx, cy` (centro), `rx, ry` (radios) |
| `"line"` | `from, to` (dos `Point`) |
| `"path"` | `d`: un path SVG libre (para la pluma o las curvas bezier) |

```ts
const cuadrado: Shape = {
  type: "rect",
  x: 10, y: 10, width: 100, height: 100,
  fill: "#1f5c8f",
  stroke: "#5fe6f0",
  strokeWidth: 2,
};
```

## Funciones

```ts
import { drawShape } from "@dottosora/vector";

drawShape(ctx, cuadrado);
```

| Función | Para qué |
|---|---|
| `drawShape(ctx, shape)` | Pinta la forma en el canvas (primero el relleno, luego el borde) |
| `shapeToSvgPath(shape)` | Devuelve el path en texto (`"M 10 10 H 110 ..."`). Sirve para exportar a `.svg` o detectar clics |

## Añadir una forma nueva (ej. un polígono)

1. En `src/shapes.ts`, añade el caso al tipo `Shape`: `| { type: "polygon"; points: Point[] }`
2. Añade su `case "polygon":` en `shapeToSvgPath`.
3. TypeScript te avisará si te olvidas de algún `case`.

## Depende de

`@dottosora/core` (tipos `Point` y `Color`).
