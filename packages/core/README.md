# @dottosora/core

**Lo común a los 3 modos de dibujo** (canvas, vector y pixel).
Si algo lo necesitan dos o más modos, va aquí para no repetirlo.

No dibuja nada por sí mismo. Solo tiene tipos y utilidades.

## Qué hay dentro

| Archivo | Qué hace |
|---|---|
| `src/types.ts` | Tipos básicos: `Point`, `Color`, `Size` |
| `src/history.ts` | Deshacer / rehacer (`createHistory`) |
| `src/index.ts` | La "puerta": lo que se puede importar desde fuera |

## Tipos

```ts
Point  // { x, y, pressure? }  → un punto del lienzo. pressure (0–1) solo con lápiz/tableta
Color  // string               → cualquier color CSS: "#5fe6f0", "rgb(...)"
Size   // { width, height }
```

## Deshacer / rehacer

`createHistory(estadoInicial)` guarda "fotos" del dibujo para poder ir atrás y adelante.

```ts
import { createHistory } from "@dottosora/core";

const history = createHistory(estadoInicial);

history.push(estadoNuevo); // guarda un cambio
history.undo();            // vuelve atrás  → devuelve el estado
history.redo();            // vuelve adelante → devuelve el estado
history.present();         // estado actual
history.canUndo();         // ¿hay algo que deshacer? (para desactivar el botón)
history.canRedo();
```

- Guarda como máximo **100 pasos**. Se cambia con `createHistory(estado, 200)`.
- Si haces `push` después de deshacer, se pierde lo que había para rehacer, como en cualquier programa de dibujo.

> ⚠️ **Regla importante:** no modifiques el estado, crea uno nuevo en cada cambio.
> Si haces `grid.pixels[0] = "red"`, cambias también la foto guardada y deshacer deja de funcionar.
> Por eso las funciones de `pixel`, `vector` y `canvas` siempre devuelven datos nuevos.

## Lo usan

`@dottosora/canvas`, `@dottosora/vector`, `@dottosora/pixel` y `apps/web`.
