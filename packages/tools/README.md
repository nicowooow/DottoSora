# @dottosora/tools

**Las herramientas de dibujo, una por archivo**, y el editor que las ejecuta. Sin React.

## Qué hay dentro

| Carpeta / archivo | Qué hace |
|---|---|
| `src/tool.ts` | El contrato: qué es una herramienta (`Tool`) y qué puede pedir al editor (`ToolHost`) |
| `src/editor.ts` | Dibujo + historial + zoom + herramienta activa |
| `src/settings.ts` | Ajustes de cada herramienta: cuáles usa y con qué valores empieza |
| `src/shared/` | Valen para los 3 modos: mano, cuentagotas y las guías de selección |
| `src/scene/` | Canvas y Vectorial (el dibujo es una lista de elementos) |
| `src/pixel/` | Pixel Art (el dibujo es una cuadrícula) |

Varias herramientas comparten archivo cuando son la misma con otros ajustes:
lápiz, bolígrafo, pincel, resaltador y goma de Canvas son `scene/freehand.ts` con distintos valores en `settings.ts`.

Dentro de `scene/`, `objects.ts` es lo que el panel de Seleccionar puede hacer con lo elegido
(mover, escalar, girar, bloquear, ordenar...) y `region.ts` encuentra la zona cerrada que pinta el Relleno.

## Cómo funciona una herramienta

```
down → move → move → up
       └ host.preview(doc) ┘   └ host.commit(doc) = 1 paso de deshacer
```

Nunca modifica el dibujo: crea uno nuevo y se lo pasa al editor.

## Añadir una herramienta

1. Crea su archivo con una función que devuelva un `Tool`.
2. Añádela con su id en `scene/index.ts` o `pixel/index.ts`.
3. Añade sus ajustes en `src/settings.ts` (el panel de la web se construye solo).
4. En la web, añade su icono y atajo en `apps/web/src/drawing/tool-items.ts` y el id en la lista de la página.
