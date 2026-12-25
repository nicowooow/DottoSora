# Inicio: cómo está montado DottoSora

Guía para entender **qué hay**, **por qué** y **cómo se hizo** la configuración del proyecto.
Léela de arriba a abajo la primera vez. Después úsala como chuleta.

---

## 1. La idea en una frase

> Escribes la app **una sola vez** en React (`apps/web`) y **Tauri** (`apps/desktop`) la mete dentro de una ventana de escritorio.

```
            ┌──────────────────────────┐
            │   apps/web  (React+TS)   │  ← aquí programas la app
            └────────────┬─────────────┘
                         │
          ┌──────────────┴──────────────┐
          ▼                             ▼
   Navegador (web)               apps/desktop (Tauri)
   pnpm dev:web                  pnpm dev:desktop
                                 ventana nativa que muestra
                                 la misma app de React
```

---

## 2. ¿Qué es un monorepo?

Un **monorepo** es un solo repositorio de git con **varios proyectos** dentro, cada uno con su propio `package.json`.
Usamos **pnpm workspaces** para que:

- se instalen todos juntos con **un solo** `pnpm install` en la raíz,
- haya **un solo** `pnpm-lock.yaml` (en la raíz) y un `node_modules` compartido,
- un proyecto pueda usar código de otro (ej. `packages/ui` → `apps/web`).

---

## 3. Estructura de carpetas

```
DottoSora/
├── package.json          ← raíz del monorepo: scripts para lanzar todo
├── pnpm-workspace.yaml   ← dice a pnpm qué carpetas son proyectos
├── pnpm-lock.yaml        ← versiones exactas instaladas (NO editar a mano)
├── inicio.md             ← este archivo
│
├── apps/
│   ├── web/              ← la app de React + TypeScript + Vite + Tailwind
│   │   ├── index.html        ← la página base (title, favicons, <div id="root">)
│   │   ├── vite.config.ts    ← config de Vite: plugins, alias, puerto 5173
│   │   ├── tsconfig.app.json ← config de TypeScript (incluye los alias "paths")
│   │   ├── public/           ← archivos que se sirven tal cual (favicons, manifest)
│   │   └── src/
│   │       ├── main.tsx          ← arranca React y carga global.css
│   │       ├── app.tsx           ← tabla de rutas: "/canvas" → <Canvas/> ...
│   │       ├── router/router.tsx ← mini-router propio (Link, navigate, usePathname)
│   │       ├── pages/            ← una carpeta por ruta con su index.tsx (home/, canvas/, vectorial/, pixel-art/)
│   │       ├── components/       ← piezas reutilizables (brand.tsx, header.tsx, option-to-choose.tsx...)
│   │       ├── layouts/          ← envoltorio común de las páginas
│   │       ├── styles/           ← global.css (paleta, fuentes, Tailwind) y CSS de componentes
│   │       └── assets/           ← fuentes (font/) e imágenes (img/, en .webp)
│   │
│   └── desktop/          ← la app de escritorio con Tauri
│       ├── package.json      ← solo tiene la CLI de Tauri (@tauri-apps/cli)
│       └── src-tauri/        ← el programa nativo en Rust
│           ├── tauri.conf.json   ← ⭐ config principal (ventana, de dónde sale la web)
│           ├── Cargo.toml        ← "package.json" de Rust (dependencias)
│           ├── build.rs          ← script previo a compilar (no se toca)
│           ├── src/main.rs       ← punto de entrada, llama a lib.rs
│           ├── src/lib.rs        ← aquí se configura Tauri y se añaden comandos de Rust
│           ├── capabilities/     ← permisos: qué puede hacer la web con el sistema
│           ├── icons/            ← iconos de la app (generados desde el logo)
│           └── target/           ← compilados de Rust (pesado, ignorado por git)
│
└── packages/             ← lógica de dibujo, separada de React (ver Paso 6)
    ├── tsconfig.base.json    ← config de TypeScript común a los paquetes
    ├── core/     ← @dottosora/core: tipos (Point, Color, Size) + historial deshacer/rehacer
    ├── canvas/   ← @dottosora/canvas: trazos a mano alzada (perfect-freehand)
    ├── vector/   ← @dottosora/vector: formas vectoriales (rect, elipse, línea, path)
    ├── pixel/    ← @dottosora/pixel: cuadrícula de pixel art
    └── tools/    ← @dottosora/tools: herramientas (una por archivo) y el editor que las ejecuta
```

---

## 4. Comandos del día a día

Todos se ejecutan **desde la raíz** del proyecto:

| Comando               | Qué hace                                                        |
|-----------------------|-----------------------------------------------------------------|
| `pnpm install`        | Instala las dependencias de **todos** los proyectos             |
| `pnpm dev:web`        | Abre la app en el navegador → http://localhost:5173             |
| `pnpm build:web`      | Compila la web a `apps/web/dist`                                 |
| `pnpm dev:desktop`    | Arranca Vite **y** abre la ventana de escritorio de Tauri        |
| `pnpm build:desktop`  | Crea el instalador de escritorio (`.msi` / `.exe`)               |

> 💡 `pnpm --filter web <script>` significa "ejecuta `<script>` solo en el proyecto llamado `web`".
> Así es como la raíz lanza cosas dentro de `apps/`.

Para instalar una librería **en un proyecto concreto**:

```bash
pnpm --filter web add zustand          # dependencia normal en apps/web
pnpm --filter web add -D vitest        # dependencia de desarrollo
pnpm --filter desktop add @tauri-apps/plugin-fs
```

---

## 5. Cómo se hizo, paso a paso

### Paso 1 — De Astro a React

El proyecto empezó en **Astro**. Se pasó a **React + TypeScript con Vite** dentro de `apps/web`:

1. Creaste `apps/web` con la plantilla de Vite (`react-ts`).
2. Se movieron `public/`, `src/assets/` y `src/styles/` de la raíz a `apps/web`.
3. Cada componente `.astro` se reescribió como `.tsx`:

   | Astro (antes)              | React (ahora)                      |
   |----------------------------|------------------------------------|
   | `brand.astro`              | `components/brand.tsx`             |
   | `header.astro`             | `components/header.tsx`            |
   | `option-to-choose.astro`   | `components/option-to-choose.tsx`  |
   | `choose-option.astro`      | `components/choose-option.tsx`     |
   | `Layout.astro`             | `layouts/layout.tsx` + `index.html`|
   | `pages/**/index.astro`     | `pages/home/index.tsx`, `pages/canvas/index.tsx`... |

4. Diferencias clave Astro → React:
   - `class=` → `className=`
   - El frontmatter `---` desaparece: la lógica va dentro de la función del componente.
   - `Astro.props` → los props son el parámetro de la función.
   - Astro creaba las rutas por carpetas (`pages/`). En React **no hay rutas automáticas**:
     se hizo un mini-router propio en `src/router/router.tsx` y la tabla de rutas está en `app.tsx`.
   - `<Image>` de Astro optimizaba las imágenes solo. Ahora se optimizaron a mano (paso 3).
5. Se instaló Tailwind 4 (`tailwindcss` + `@tailwindcss/vite`) y se añadió el plugin en `vite.config.ts`.
6. Se recrearon los **alias** (`@components`, `@assets`...) en **dos sitios**:
   - `vite.config.ts` → para que Vite los entienda al ejecutar.
   - `tsconfig.app.json` → para que TypeScript y VS Code los entiendan.
7. Se borró todo lo de Astro de la raíz (`src/`, `package.json` viejo, `tsconfig.json`, config de VS Code).

### Paso 2 — El router propio (`src/router/router.tsx`)

En vez de instalar `react-router`, hay 3 piezas pequeñas:

- `usePathname()` → devuelve la ruta actual (`"/canvas"`) y re-renderiza cuando cambia.
- `navigate("/canvas")` → cambia la URL **sin recargar** la página.
- `<Link href="/canvas">` → un `<a>` normal que usa `navigate` al hacer clic.

Para añadir una página nueva:

1. Crea `src/pages/mi-pagina/index.tsx` (archivos siempre en kebab-case).
2. Impórtala en `app.tsx` (`import MiPagina from '@pages/mi-pagina'`) y añádela en `routes`: `'/mi-pagina': MiPagina`.
3. Enlázala con `<Link href="/mi-pagina">`.

### Paso 3 — Optimizar imágenes

Las PNG de 1024 px (~400–560 kB cada una) se convirtieron a **WebP de 512 px**:

| Imagen      | Antes  | Ahora |
|-------------|--------|-------|
| canva       | 559 kB | 9 kB  |
| vectorial   | 405 kB | 9 kB  |
| pixel-art   | 366 kB | 59 kB |

La de pixel art se redujo con el método *nearest neighbor* (sin suavizar) para que los píxeles sigan nítidos.
Se usó la librería `sharp` en un script temporal, fuera del proyecto.

### Paso 4 — Montar el monorepo

1. `pnpm-workspace.yaml` en la raíz con `apps/*` y `packages/*`.
2. `package.json` de la raíz:
   - `"private": true` → evita publicarlo en npm por error (obligatorio en monorepos).
   - scripts `dev:web`, `dev:desktop`, etc. que usan `pnpm --filter`.
3. `pnpm install` **desde la raíz**, para que el `pnpm-lock.yaml` incluya `web` y `desktop`.

### Paso 5 — Tauri en `apps/desktop`

1. `apps/desktop/package.json` tiene `@tauri-apps/cli` y el script `"tauri": "tauri"`.
2. Se ejecutó, dentro de `apps/desktop`:

   ```bash
   pnpm tauri init --ci --app-name DottoSora --window-title DottoSora \
     --frontend-dist ../../web/dist \
     --dev-url http://localhost:5173 \
     --before-dev-command "pnpm --filter web dev" \
     --before-build-command "pnpm --filter web build"
   ```

   Eso creó la carpeta `src-tauri/`.
3. **La conexión clave** está en `src-tauri/tauri.conf.json` → `"build"`:

   ```jsonc
   "build": {
     // Antes de abrir la ventana en desarrollo, arranca Vite de apps/web
     "beforeDevCommand": "pnpm --filter web dev",
     // ...y la ventana carga esta URL (el servidor de Vite)
     "devUrl": "http://localhost:5173",
     // Antes de crear el instalador, compila la web
     "beforeBuildCommand": "pnpm --filter web build",
     // ...y mete dentro del instalador esa carpeta compilada
     // (ruta relativa a src-tauri/ → sube 2 niveles hasta apps/ y entra en web/dist)
     "frontendDist": "../../web/dist"
   }
   ```

4. Ajustes hechos después:
   - `identifier`: `com.nicowooow.dottosora` (el que trae por defecto, `com.tauri.dev`, no deja compilar el instalador).
   - Ventana: 1280×800, mínimo 800×600, centrada.
   - `Cargo.toml`: nombre `dottosora`, descripción y autor.
   - Iconos generados desde el logo: `pnpm tauri icon ../web/public/web-app-manifest-512x512.png`.
5. En `apps/web/vite.config.ts` se añadió:
   - `server.port: 5173` + `strictPort: true` → Tauri siempre busca el puerto 5173. Si está ocupado, Vite falla en vez de irse a otro puerto que Tauri no conoce.
   - `clearScreen: false` → no borra la terminal, para ver también los mensajes de Rust.

> ℹ️ `tauri.conf.json` es JSON puro y **no admite comentarios**. Por eso las explicaciones están aquí.

### Paso 6 — La lógica de dibujo en `packages/`

**Idea:** React solo se encarga de la interfaz (botones, menús, el `<canvas>`).
**Cómo** se dibuja (trazos, formas, píxeles, deshacer) vive en paquetes aparte, sin React:

```
apps/web (React)  ──usa──▶  @dottosora/canvas ─┐
                  ──usa──▶  @dottosora/vector ─┼──usan──▶ @dottosora/core
                  ──usa──▶  @dottosora/pixel  ─┘
```

Ventajas:
- La lógica se puede probar y reutilizar sin la interfaz (por ejemplo, en un worker o en otra app).
- Los 3 modos no se mezclan entre sí. Lo común (tipos, historial) está una sola vez, en `core`.

**Cómo está hecho cada paquete:**

```
packages/canvas/
├── package.json    ← "name": "@dottosora/canvas", "exports": { ".": "./src/index.ts" }
├── tsconfig.json   ← extends ../tsconfig.base.json
└── src/
    ├── index.ts    ← lo que se puede importar desde fuera (la "puerta" del paquete)
    └── stroke.ts   ← el código
```

- `"exports": { ".": "./src/index.ts" }` → el paquete exporta **TypeScript directamente**. No hay que compilarlo: Vite lo procesa al usarlo desde la web.
- Las dependencias internas usan `"workspace:*"` (ej. `"@dottosora/core": "workspace:*"`). Así pnpm enlaza la carpeta local en vez de buscarla en npm.
- `perfect-freehand` se movió de `apps/web` a `packages/canvas`, porque es lógica de dibujo.
- TypeScript se instaló una sola vez en la **raíz** (`pnpm add -D -w typescript`) y lo comparten todos.

**Qué trae cada uno:**

| Paquete | Exporta |
|---|---|
| `@dottosora/core` | `Point`, `Color`, `Size`, `createHistory()` (deshacer/rehacer genérico) |
| `@dottosora/canvas` | `Stroke`, `drawStroke(ctx, stroke)`, `strokeToPath()`, `defaultStrokeOptions` |
| `@dottosora/vector` | `Shape` (rect, ellipse, line, path), `drawShape(ctx, shape)`, `shapeToSvgPath()` |
| `@dottosora/pixel` | `PixelGrid`, `createGrid()`, `getPixel()`, `setPixel()`, `pointToCell()`, `drawGrid()` |
| `@dottosora/tools` | `createEditor()`, `createSceneTools()` (canvas y vectorial), `createPixelTools()`. Ver su README para añadir una herramienta |

**Usarlos desde React:**

```tsx
import { createHistory } from "@dottosora/core";
import { createGrid, setPixel, drawGrid } from "@dottosora/pixel";

const history = createHistory(createGrid(32, 32));
history.push(setPixel(history.present(), 3, 4, "#5fe6f0"));
drawGrid(ctx, history.present(), 16); // cada píxel = 16 px en pantalla
```

**Regla importante:** las funciones **no modifican** los datos, siempre devuelven unos nuevos (`setPixel` devuelve otra cuadrícula). Así `createHistory` puede guardar cada versión para deshacer.

**Añadir algo nuevo a un paquete:**
1. Escribe la función en un archivo de `src/` (ej. `packages/pixel/src/fill.ts`).
2. Expórtala en `src/index.ts`.
3. Ya la puedes importar desde la web: `import { floodFill } from "@dottosora/pixel"`.

**Comprobar tipos de un paquete:** `pnpm --filter @dottosora/pixel typecheck`

---

## 6. Requisitos en tu PC

- **Node** ≥ 22 y **pnpm** 11
- **Rust** (`rustup`). Ya lo tienes: `rustc 1.96`.
- En Windows: **Microsoft C++ Build Tools** y **WebView2** (en Windows 11 ya viene).

La **primera vez** que ejecutes `pnpm dev:desktop`, Rust tarda varios minutos en compilar todo. Las siguientes veces es rápido.

---

## 7. Problemas conocidos

### ❌ "Una directiva de Control de aplicaciones bloqueó este archivo (os error 4551)"

Al compilar Tauri, Cargo crea pequeños programas temporales en `src-tauri/target/`. Windows (**Control inteligente de aplicaciones** / Smart App Control) puede bloquearlos porque no están firmados.
Pasó al configurar el proyecto.

- Prueba primero `pnpm dev:desktop` desde **tu** terminal: a veces solo falla en entornos automatizados.
- Si te sigue pasando, ve a **Seguridad de Windows → Control de aplicaciones y navegador → Control inteligente de aplicaciones**.
  ⚠️ Si lo **desactivas**, Windows no deja volver a activarlo sin reinstalar el sistema. Infórmate antes de decidir.

### ❌ `pnpm lint` falla con "typescript-eslint does not support TS 7.0"

La plantilla de Vite trae TypeScript 7, que `typescript-eslint` aún no soporta. No afecta a `dev` ni a `build`.
Arreglo: `pnpm --filter web add -D typescript@~6`.

### ❌ "Port 5173 is already in use"

Ya tienes otro `pnpm dev:web` abierto. Ciérralo, porque Tauri necesita exactamente ese puerto.

### ⚠️ Recargar en una ruta dentro de Tauri

El router usa rutas tipo `/canvas`. Navegar con los enlaces siempre funciona.
Si en la versión **instalada** de escritorio recargas estando en `/canvas` y sale una página en blanco, se cambia el router a rutas con `#` (`#/canvas`). Es un cambio pequeño en `router.tsx`.

---

## 8. Siguientes pasos (cuando los necesites)

- **Funciones solo de escritorio** (guardar archivos, menús nativos...):
  `pnpm --filter web add @tauri-apps/api` y en React:

  ```ts
  import { isTauri } from '@tauri-apps/api/core'

  if (isTauri()) {
    // código que solo corre en la app de escritorio
  }
  ```

- **Componentes compartidos**: si web y desktop llegan a tener interfaces distintas, crea `packages/ui` con los componentes de React, siguiendo el mismo patrón que los paquetes de dibujo (Paso 6).
- **Fuentes**: `DotGothic16-Regular.ttf` pesa 2 MB. Convertirla a `.woff2` y dejar solo los caracteres usados la reduciría muchísimo.
