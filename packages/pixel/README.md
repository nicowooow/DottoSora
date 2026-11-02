# @dottosora/pixel

**Motor del modo Pixel Art: una cuadrícula de píxeles.**

## Cómo funciona

El dibujo es una **cuadrícula** de `width × height` celdas. Cada celda tiene un color o `null` (vacía o transparente).

Aunque se vea como una tabla, se guarda en una **lista plana**, fila tras fila:

```
cuadrícula 3×2           lista "pixels"
┌───┬───┬───┐
│ 0 │ 1 │ 2 │   →   [ 0, 1, 2, 3, 4, 5 ]
├───┼───┼───┤
│ 3 │ 4 │ 5 │       posición = y * width + x
└───┴───┴───┘
```

## Qué hay dentro

| Archivo | Qué hace |
|---|---|
| `src/grid.ts` | El tipo `PixelGrid` y todas las funciones |
| `src/index.ts` | La "puerta": lo que se puede importar desde fuera |

## Funciones

```ts
import { createGrid, setPixel, drawGrid } from "@dottosora/pixel";

let grid = createGrid(32, 32);              // lienzo de 32×32, vacío
grid = setPixel(grid, 3, 4, "#5fe6f0");     // pinta la celda (3, 4)
grid = setPixel(grid, 3, 4, null);          // la borra (goma)
drawGrid(ctx, grid, 16);                    // pinta en el canvas, cada píxel = 16 px
```

| Función | Para qué |
|---|---|
| `createGrid(width, height)` | Crea una cuadrícula vacía |
| `getPixel(grid, x, y)` | Color de una celda (`null` si está vacía o fuera del lienzo) |
| `setPixel(grid, x, y, color)` | Pinta una celda y **devuelve una cuadrícula nueva**. `null` = borrar |
| `pointToCell(punto, cellSize)` | Convierte la posición del ratón (en px) en la celda que hay debajo |
| `drawGrid(ctx, grid, cellSize)` | Pinta toda la cuadrícula en el canvas, con bordes nítidos |

## `cellSize` = el zoom

`cellSize` es cuántos píxeles de pantalla ocupa cada píxel del dibujo:

- `cellSize = 1` → tamaño real (un dibujo de 32×32 se ve diminuto)
- `cellSize = 16` → cada píxel es un cuadrado de 16×16 en pantalla

Usa el **mismo** `cellSize` en `drawGrid` y en `pointToCell`. Si no, el clic cae en otra celda.

## Ejemplo: pintar con el ratón

```ts
canvas.addEventListener("pointerdown", (e) => {
  const { x, y } = pointToCell({ x: e.offsetX, y: e.offsetY }, 16);
  grid = setPixel(grid, x, y, "#5fe6f0");
  drawGrid(ctx, grid, 16);
});
```

## ¿Por qué `setPixel` devuelve una cuadrícula nueva?

Así funciona el deshacer de `@dottosora/core`: cada versión es un objeto distinto y el historial puede guardarlas todas.
Si pintas una celda que ya tiene ese color, o una fuera del lienzo, devuelve **la misma** cuadrícula. Así no se llena el historial de cambios vacíos.

## Depende de

`@dottosora/core` (tipos `Point` y `Color`).
