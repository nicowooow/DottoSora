# @dottosora/canvas

**Motor del modo Canvas: dibujo a mano alzada**, como con un pincel o un lápiz.

Usa la librería [perfect-freehand](https://github.com/steveruizok/perfect-freehand).
Hace que el trazo sea más grueso o más fino según la velocidad o la presión del lápiz.

## Cómo funciona

1. Mientras el usuario arrastra el ratón o el lápiz, guardas los **puntos** por donde pasa.
2. `perfect-freehand` convierte esos puntos en el **contorno** del trazo: una forma con grosor variable, no una línea.
3. Ese contorno se rellena en el `<canvas>`.

```
puntos del ratón  →  perfect-freehand  →  contorno  →  ctx.fill()
   • • • • •                              ╭───────╮
                                          ╰───────╯
```

## Qué hay dentro

| Archivo | Qué hace |
|---|---|
| `src/stroke.ts` | Todo: el tipo `Stroke` y las funciones para dibujarlo |
| `src/center-line.ts` | Quita el temblor de la mano sin retrasar ni recortar el trazo |
| `src/index.ts` | La "puerta": lo que se puede importar desde fuera |

## Un trazo

```ts
type Stroke = {
  points: Point[]; // por dónde pasó el ratón/lápiz
  color: Color;    // "#5fe6f0"
  size: number;    // grosor base en px
};
```

## Funciones

```ts
import { drawStroke } from "@dottosora/canvas";

drawStroke(ctx, { points, color: "#5fe6f0", size: 8 });
```

| Función | Para qué |
|---|---|
| `drawStroke(ctx, stroke)` | Pinta el trazo en el canvas. **Es la que usarás casi siempre.** |
| `strokeToPath(stroke)` | Devuelve el trazo como `Path2D`, por si quieres pintarlo tú o detectar clics sobre él |
| `outlineToSvgPath(contorno)` | Convierte el contorno en texto SVG (`"M ... Q ... Z"`). Sirve para exportar a `.svg` |
| `defaultStrokeOptions` | Los ajustes del "pincel" (ver abajo) |

## Ajustar el tacto del pincel

`defaultStrokeOptions` en `src/stroke.ts`:

| Opción | Qué cambia | 0 = | 1 = |
|---|---|---|---|
| `thinning` | Cuánto adelgaza al ir rápido | grosor fijo | muy variable |
| `smoothing` | Suavidad del borde | borde con picos | muy suave |
| `streamline` | Quita el temblor de la mano | sigue el ratón exacto | muy "perezoso" |

También se pueden cambiar en una sola llamada: `drawStroke(ctx, stroke, { thinning: 0 })`.

- **Con ratón** no hay presión, así que se simula según la velocidad (`simulatePressure`).
- **Con lápiz o tableta**, si los puntos traen `pressure`, se usa la presión real.

## Depende de

`@dottosora/core` (tipos `Point` y `Color`) y `perfect-freehand`.
