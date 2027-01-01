# Falta: qué le queda a DottoSora para ser un buen editor

Ordenado por prioridad: lo de arriba es lo que más se nota al dibujar.
Marca con `[x]` lo que se vaya terminando.

## 1. Se ve en la app, pero no hace nada

- [x] **Botón Cuadrícula** (`Ctrl+'`).
- [x] **Botón Regla** (`Shift+R`).
- [x] **Cuadrícula de Vectorial** (puntos, líneas, isométrica y separación).
- [x] **Cuadrícula de tiles** en Pixel Art.
- [x] Recordar en cada dibujo si la cuadrícula y la regla estaban puestas.
- [ ] Cambiar el tipo y la separación de la cuadrícula con el dibujo ya creado.
- [ ] **Animación** en Pixel Art (cuadros y fps): se guarda, pero no hay línea de tiempo, ni cuadros, ni reproducción.
- [ ] **Escala del dibujo** (1:100...) en Vectorial y **perfil de color** en Canvas: se guardan, pero no se usan.

## 2. Imprescindible

- [x] **Capas**: crear, ordenar, ocultar, bloquear, opacidad, mezcla, recortar, duplicar y unir.
- [ ] Capas: carpetas, elegir varias a la vez y mover lo seleccionado a otra capa.
- [x] **Copiar, cortar y pegar** (`Ctrl+C / X / V`), también entre dibujos y con otros programas (fotos y texto).
- [x] **Seleccionar todo** (`Ctrl+A`) y duplicar con teclado (`Ctrl+D`).
- [x] **Agrupar y desagrupar** elementos.
- [x] **Pegar imágenes** de fuera con `Ctrl+V`.
- [x] Importar imágenes y proyectos con un botón (`Ctrl+I`), en una capa nueva o en la actual.
- [ ] Importar imágenes arrastrándolas al lienzo.
- [x] **Exportar SVG** en Vectorial. La textura del lápiz y la tiza sale lisa.
- [x] **Opciones al exportar PNG**: escala (x2, x4...) y fondo transparente.
- [x] Exportar solo lo seleccionado, solo lo dibujado, una zona marcada a mano o algunas capas, con el margen que se quiera; en PNG, JPG, WebP, PDF, SVG o proyecto.
- [ ] **Guardado automático** en la lista de dibujos. Hoy el dibujo abierto sobrevive a refrescar, pero en la lista solo entra al guardar.

## 3. Mejorar lo que ya hay

### Selección
- [ ] Conservar lo seleccionado al deshacer y rehacer.
- [x] Guías al mover: se pega a bordes y centros.
- [ ] Que se pegue también a la cuadrícula, y al escalar.
- [x] Repartir varios elementos con la misma separación.
- [x] En Pixel Art: voltear, girar y ampliar la zona seleccionada.

### Dibujo a mano
- [x] La goma de Canvas respeta lo bloqueado.
- [x] Más pinceles: aerógrafo, acuarela, tiza.
- [x] Reconocer formas dibujadas a mano, en Canvas y Vectorial (círculo, flecha, estrella...).
- [x] Simetría al dibujar y línea recta con Shift.
- [x] Pinceles propios: se suben en Extras → Materiales (.abr de Photoshop, .psd, SVG o imagen).
- [ ] Guardar un pincel con sus ajustes.
- [x] Atajo para cambiar el grosor sin abrir ajustes (`+` y `-`).

### Vectorial
- [ ] Unir, restar y cortar formas entre sí.
- [x] Añadir y quitar nodos en una curva ya hecha.
- [x] Más formas: polígono, estrella, flecha.
- [x] Degradados.

### Texto
- [x] Negrita y cursiva.
- [x] Fuentes propias: subidas o instaladas en el equipo.
- [x] Fórmulas en LaTeX, también desde la IA.
- [x] Pasar a texto lo escrito a mano. Solo en la app de Windows: usa su reconocedor, sin internet.
- [ ] Pasar a texto en la web, Mac y Linux: el navegador no trae nada para eso, haría falta un modelo aparte.
- [x] Alineación, separación entre líneas y ancho máximo.
- [x] Partes con otro color, grosor o tamaño.

### Pixel Art
- [ ] Editar e importar paletas.
- [x] Reemplazar un color por otro en todo el dibujo (bote con "Todo ese color").
- [x] Luces y sombras, tramas y lápiz sin esquinas dobles.
- [ ] Exportar hoja de sprites y GIF (necesita la animación).

## 4. Comodidad

- [ ] **Tablet y móvil**: zoom y mover con dos dedos. Hoy solo hay rueda y clic central.
- [x] Lista de atajos dentro de la app, y poder cambiarlos (Extras → Atajos).
- [ ] Ver el porcentaje de zoom, con botones para ajustar a pantalla y 100 %.
- [x] Galería por modo: carpetas, recientes, papelera, renombrar, mover y duplicar.
- [ ] Galería: buscar, agrupar por fecha, mover carpetas y elegir varios dibujos a la vez.
- [ ] Historial visible, para volver a un paso concreto.

- [ ] Materiales: que viajen con el dibujo al exportar el proyecto y al traerlo de la web. Hoy el trazo sale liso y el texto con otra letra.

## 5. Técnico

- [ ] **Pruebas automáticas** en el repositorio: hoy no hay ninguna. Empezar por `packages/*`, que no dependen de React.
- [ ] Medir y mejorar los dibujos grandes: se repinta la escena entera en cada cambio.
- [x] **Escritorio**: traer los dibujos del navegador del mismo equipo («Traer de la web»).
- [x] **Escritorio**: MCP para que una IA vea el dibujo y dibuje en él (`apps/web/src/mcp` y `mcp_server.rs`).
- [ ] Al publicar la web, poner su dirección en `apps/desktop/src-tauri/src/web_import.rs` (`WEB_ORIGIN`).
- [ ] **Escritorio (Tauri)**: abrir y guardar archivos con las ventanas del sistema. Hoy usa lo mismo que el navegador.
- [ ] Que GitHub compile y pase las pruebas en cada push.

## Por dónde empezar

1. Animación de Pixel Art. Ya se puede apoyar en las capas.
2. Zoom y mover con dos dedos.
3. Guardado automático en la lista de dibujos.
