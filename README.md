<div align="center">

<img src="apps/web/public/web-app-manifest-192x192.png" width="96" alt="Logo de DottoSora" />

# DottoSora ドット空

**Una app para dibujar de tres maneras: a mano, con vectores o píxel a píxel.**

Funciona en el navegador y como app de escritorio. Sin cuentas: tus dibujos se quedan en tu equipo.

![React](https://img.shields.io/badge/React_19-0B1630?logo=react&logoColor=5FE6F0)
![TypeScript](https://img.shields.io/badge/TypeScript-0B1630?logo=typescript&logoColor=5FE6F0)
![Vite](https://img.shields.io/badge/Vite-0B1630?logo=vite&logoColor=5FE6F0)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0B1630?logo=tailwindcss&logoColor=5FE6F0)
![Tauri](https://img.shields.io/badge/Tauri-0B1630?logo=tauri&logoColor=5FE6F0)

<img src="docs/capturas/inicio.webp" alt="Pantalla de inicio: elegir entre Canvas, Vectorial y Pixel Art" />

</div>

## Los tres modos

### Canvas: a mano alzada

Para bocetos, apuntes e ilustración. Lápiz con textura, bolígrafo, pincel, resaltador, aerógrafo, acuarela y tiza, o tus propios pinceles. El trazo sigue tu mano y **detecta la presión del lápiz**.

<img src="docs/capturas/canvas.webp" alt="Modo Canvas con un paisaje nocturno pintado en varias capas" />

### Vectorial: formas que no pierden calidad

Pluma, nodos editables, polígonos, estrellas, flechas y degradados. Todo se puede volver a editar y se exporta a **SVG**.

<img src="docs/capturas/vectorial.webp" alt="Modo Vectorial editando los nodos de una ola" />

### Pixel Art: celda a celda

Paletas como PICO-8 o Game Boy, tramas, luces y sombras, y lápiz sin esquinas dobles. La goma enseña las celdas exactas que va a borrar.

<img src="docs/capturas/pixel-art.webp" alt="Modo Pixel Art con una isla y un torii bajo la luna" />

## Qué más hace

- **Capas** con opacidad, modos de mezcla, recorte y bloqueo.
- **Selección rápida**: el clic derecho es el lazo, con cualquier herramienta, y el selector de color cambia todo lo elegido a la vez.
- **Reconoce formas**: dibuja un círculo o una flecha a mano y te ofrece la versión perfecta (Canvas y Vectorial).
- **Lienzo infinito** o una hoja del tamaño que quieras, con cuadrícula y regla.
- **Exporta** a PNG, JPG, WebP, PDF, SVG (solo en Vectorial) o como proyecto: el dibujo entero, lo elegido o una zona.
- **Materiales propios**: pinceles de Photoshop (`.abr`), fuentes e imágenes.
- **Fórmulas en LaTeX** (Canvas y Vectorial): con la herramienta Texto, solas o mezcladas con texto. La IA también puede escribirlas.
- **Textos** con ancho máximo, alineación y partes de otro color, grosor o tamaño (Canvas y Vectorial).
- **Sombra y brillo de neón** en formas, textos e imágenes. Las imágenes también se recortan y se redondean.
- **Varios dibujos en un PDF**: una página cada uno.
- **Atajos** que puedes cambiar a tu gusto.
- **De letra a texto**: convierte lo escrito a mano, solo en la app de Windows y sin internet.

<img src="docs/capturas/seleccion.webp" alt="Varios trazos elegidos a la vez mientras se les cambia el color" />

## Dibujar con una IA (MCP)

La app de escritorio trae un servidor [MCP](https://modelcontextprotocol.io): una IA como Claude puede ver el dibujo abierto y dibujar en él, en los tres modos. Lo ves en el momento y lo deshaces con `Ctrl+Z`.

1. En el inicio, pulsa **Conectar con una IA (MCP)** y luego **Iniciar MCP**.
2. Elige tu IA (Claude Code, Claude Desktop, Cursor u otra) y copia lo que sale.
3. Pídele algo: «dibuja un faro al atardecer en DottoSora».

Para lo de clase tiene atajos propios: gráficas de una función, listas de puntos, títulos y tarjetas con fórmulas. También puede usar y guardar tus piezas.

Está apagado hasta que lo inicias, solo escucha en tu equipo y pide una clave. La IA puede abrir, crear, cambiar y guardar dibujos, pero no borrarlos. También puede poner imágenes de tu equipo, escribir fórmulas, capturar la ventana y exportar a PNG, JPG, WebP, PDF o SVG, sin escribir encima de ningún archivo, y ordenar la galería: carpetas, nombres y copias. Lo que hace en la galería no se deshace con `Ctrl+Z`.

## Mis piezas

Guarda algo ya dibujado y ponlo en cualquier otra hoja: elígelo con **Seleccionar** y pulsa **Guardar en Mis piezas**. Las tienes arriba, en **Mis piezas** (`Shift+M`), y se ordenan en **Extras → Materiales**. Las de Canvas y Vectorial valen en los dos; las de Pixel Art, solo allí.

## La galería

Los dibujos se guardan en una galería por modo, con carpetas, recientes y papelera.

<img src="docs/capturas/galeria.webp" alt="Galería con los dibujos de Canvas" />

## Atajos para empezar

| Tecla | Qué hace |
|---|---|
| `P` · `N` · `B` · `E` | Lápiz · Bolígrafo · Pincel · Goma (en Pixel Art, solo Lápiz y Goma) |
| `V` | Seleccionar |
| `L` o clic derecho | Lazo |
| `C` | Color |
| `S` | Ajustes de la herramienta |
| `+` · `-` | Cambiar el grosor |
| Rueda · clic central | Acercar · mover la vista |
| `Ctrl+Z` · `Ctrl+Shift+Z` | Deshacer · rehacer |
| `Ctrl+S` | Guardar en la galería |
| `Ctrl+Shift+5` | Captura de pantalla: todo o una parte, al portapapeles |

La lista completa está dentro de la app, en **Extras → Atajos**.

## Ponerla en marcha

Necesitas **Node 22 o superior** y **pnpm 11**. Para la app de escritorio, también [**Rust** y lo que pide Tauri](https://tauri.app/start/prerequisites/).

```bash
git clone https://github.com/nicowooow/DottoSora.git
cd DottoSora
pnpm install
pnpm dev:web        # en el navegador: http://localhost:5173
```

| Comando | Qué hace |
|---|---|
| `pnpm dev:web` | Abre la app en el navegador |
| `pnpm build:web` | Compila la web en `apps/web/dist` |
| `pnpm dev:desktop` | Abre la app de escritorio |
| `pnpm build:desktop` | Crea el instalador de escritorio |

## Cómo está organizada

```
apps/
  web/        la app, en React
  desktop/    la ventana de escritorio, con Tauri
packages/
  core/       geometría e historial
  canvas/     trazos a mano y pinceles
  vector/     formas y reconocimiento
  pixel/      cuadrícula de píxeles
  tools/      herramientas, capas y editor
```

La lógica de dibujo vive en `packages/` y no depende de React.

- [`inicio.md`](inicio.md): cómo está montado el proyecto, paso a paso.
- [`falta.md`](falta.md): qué está hecho y qué queda por hacer.
