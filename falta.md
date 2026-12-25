# Falta: qué le queda a DottoSora para ser un buen editor

Ordenado por prioridad: lo de arriba es lo que más se nota al dibujar.
Marca con `[x]` lo que se vaya terminando.

## 1. Se ve en la app, pero no hace nada

- [ ] **Botón Cuadrícula** (`Ctrl+'`): está vacío en `header.tsx`.
- [ ] **Botón Regla** (`Shift+R`): igual.
- [ ] **Cuadrícula de Vectorial** (puntos, líneas, isométrica y separación): se elige al crear el dibujo, pero no se pinta.
- [ ] **Cuadrícula de tiles** en Pixel Art: igual.
- [ ] **Animación** en Pixel Art (cuadros y fps): se guarda, pero no hay línea de tiempo, ni cuadros, ni reproducción.
- [ ] **Escala del dibujo** (1:100...) en Vectorial y **perfil de color** en Canvas: se guardan, pero no se usan.

## 2. Imprescindible

- [ ] **Capas**: crear, ordenar, ocultar, bloquear, opacidad. Hoy el orden, ocultar y bloquear van elemento a elemento.
- [ ] **Copiar, cortar y pegar** (`Ctrl+C / X / V`), también entre dibujos.
- [ ] **Seleccionar todo** (`Ctrl+A`) y duplicar con teclado (`Ctrl+D`).
- [ ] **Agrupar y desagrupar** elementos.
- [ ] **Importar imágenes**: como referencia o como parte del dibujo.
- [ ] **Exportar SVG** en Vectorial. Hoy solo hay `.png` y `.json`.
- [ ] **Opciones al exportar PNG**: escala (x2, x4...), fondo transparente y solo lo seleccionado. En Pixel Art, sin escala sale a 32 × 32.
- [ ] **Guardado automático** en la lista de dibujos. Hoy el dibujo abierto sobrevive a refrescar, pero en la lista solo entra al guardar.

## 3. Mejorar lo que ya hay

### Selección
- [ ] Conservar lo seleccionado al deshacer y rehacer.
- [ ] Guías al mover: que se pegue a bordes, centros y cuadrícula.
- [ ] Repartir varios elementos con la misma separación.
- [ ] En Pixel Art: voltear, girar y escalar la zona seleccionada.

### Dibujo a mano
- [ ] La goma de Canvas también borra lo bloqueado: es un trazo que tapa todo lo que hay debajo.
- [ ] Más pinceles: aerógrafo, acuarela, tiza. Y poder guardar los propios.
- [ ] Atajo para cambiar el grosor sin abrir ajustes (`[` y `]`).

### Vectorial
- [ ] Unir, restar y cortar formas entre sí.
- [ ] Añadir y quitar nodos en una curva ya hecha.
- [ ] Más formas: polígono, estrella, flecha.
- [ ] Degradados.

### Texto
- [ ] Negrita, cursiva, alineación y separación entre líneas.

### Pixel Art
- [ ] Editar e importar paletas.
- [ ] Reemplazar un color por otro en todo el dibujo.
- [ ] Exportar hoja de sprites y GIF (necesita la animación).

## 4. Comodidad

- [ ] **Tablet y móvil**: zoom y mover con dos dedos. Hoy solo hay rueda y clic central.
- [ ] **Lista de atajos** dentro de la app (`?`).
- [ ] Ver el porcentaje de zoom, con botones para ajustar a pantalla y 100 %.
- [ ] Buscar, renombrar y duplicar dibujos desde la lista.
- [ ] Historial visible, para volver a un paso concreto.

## 5. Técnico

- [ ] **Pruebas automáticas** en el repositorio: hoy no hay ninguna. Empezar por `packages/*`, que no dependen de React.
- [ ] Medir y mejorar los dibujos grandes: se repinta la escena entera en cada cambio.
- [ ] **Escritorio (Tauri)**: abrir y guardar archivos con las ventanas del sistema. Hoy usa lo mismo que el navegador.
- [ ] Que GitHub compile y pase las pruebas en cada push.

## Por dónde empezar

1. Cuadrícula y regla, que ya tienen botón.
2. Copiar y pegar, y seleccionar todo.
3. Capas. Mejor pronto: cambia cómo se guarda el dibujo, y cuanto más haya encima, más cuesta.
4. Exportar SVG y PNG con escala.
5. Animación de Pixel Art.
