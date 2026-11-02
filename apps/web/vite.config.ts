// Configuración de Vite (el servidor de desarrollo y empaquetador de la app web).
// Esta misma app la usa Tauri en apps/desktop, por eso hay opciones pensadas para él.
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";

// Convierte "components" -> ruta absoluta a ./src/components
const src = (path: string) =>
  fileURLToPath(new URL(`./src/${path}`, import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(), // soporte para JSX/TSX y recarga en caliente
    babel({ presets: [reactCompilerPreset()] }), // React Compiler: memoiza componentes solo
    tailwindcss(), // Tailwind 4 (lee @import "tailwindcss" de styles/global.css)
  ],

  // Alias para importar sin rutas relativas largas: '@components/Brand'
  // ⚠ Si añades uno aquí, añádelo también en tsconfig.app.json -> "paths"
  resolve: {
    alias: {
      "@assets": src("assets"),
      "@components": src("components"),
      "@layouts": src("layouts"),
      "@pages": src("pages"),
      "@styles": src("styles"),
      "@router": src("router"),
      "@utils": src("utils"),
      "@": src(""),
    },
  },

  // --- Opciones para que Tauri funcione bien ---
  // No borrar la terminal: así ves también los mensajes de Rust/Tauri.
  clearScreen: false,
  server: {
    // Tauri espera la app SIEMPRE en el puerto 5173 (tauri.conf.json -> devUrl).
    // Si está ocupado, Vite da error en vez de cambiarse a otro puerto.
    port: 5173,
    strictPort: true,
  },
});
