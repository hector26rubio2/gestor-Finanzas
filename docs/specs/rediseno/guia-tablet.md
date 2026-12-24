# Guía visual de tableta

Objetivo: que cada vista en tableta (`Pantalla.dispositivo() === 'tableta'`, de 600 a 1279 px, y desde 1280 px cuando el puntero principal es táctil) hable el mismo idioma que el móvil ya cerrado ([guia-movil.md](guia-movil.md)) pero aproveche el ancho: dos columnas, lista y detalle, paneles laterales en lugar de hojas a pantalla completa.

## Principio: tableta nativa, no móvil estirado

La tableta no es el móvil con más ancho ni el escritorio encogido. Cada vista de tableta se diseña como lo haría una app nativa de iPad: composición propia por orientación y componentes propios de tableta (archivo propio, nunca el componente móvil con otras clases).

- Prohibido reutilizar en tableta las filas de lista móvil, las hojas inferiores, los chips móviles y las tarjetas apiladas estiradas.
- Dos composiciones por vista: horizontal (≥ 1024 px o aspecto apaisado: 1024 × 768, 1180 × 820, 1279 × 800) y vertical (600 × 960, 768 × 1024, 820 × 1180). No es la misma rejilla apilada: cada orientación tiene su propia disposición. `Pantalla.orientacion()` decide.
- Táctil de 44 px, cuerpo de 15–16 px, superficies con sombra suave sin borde duro, detalle persistente o en panel lateral, nunca hoja inferior.

## Tamaños de revisión

600 × 960, 768 × 1024 y 820 × 1180 en vertical; 1024 × 768 y 1180 × 820 en horizontal; 1279 × 800 como borde superior; 1333 × 800 y 1502 × 901 táctiles (tabletas de 11 pulgadas). Claro, oscuro y un tema propio (arena).

## Base que se hereda del móvil

- Mismos tokens: acento violeta, tarjetas `bg-card rounded-card shadow-card` sin borde, héroe con `bg-hero`, chips de estado tintados, filas de lista con icono tintado de 40 px, cifras `tabular-nums font-bold`, moneda con `store.money()`.
- Mismo segmentado, chips de filtro, encabezado de sección («Título · Ver todos ›»), estados vacíos y esqueletos.
- Textos de al menos 12 px y controles táctiles de al menos 44 px.

## Lo propio de tableta

| Pieza                | Cómo se ve                                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Navegación           | Riel lateral de iconos con la página activa marcada como en la barra inferior móvil (pastilla `bg-accent`, icono `text-primary`) y nombre accesible; sin barra inferior.       |
| Cabecera             | Título de la vista a la izquierda (no fila vacía arriba); a la derecha buscar, campana y una acción principal. Nada de dos barras de acciones apiladas.                        |
| Márgenes             | `px-6` y `gap-5`; ancho de contenido completo, sin columnas estrechas centradas.                                                                                               |
| Héroe e indicadores  | En vertical: héroe a lo ancho y 4 indicadores en una fila. En horizontal: héroe y cuadrícula 2 × 2 lado a lado. Las cifras nunca se truncan con «…»: se compacta el formato.   |
| Listas con detalle   | Horizontal: lista a la izquierda (≈ 40 %) y detalle a la derecha, con selección conservada al rotar. Vertical: lista a lo ancho y detalle en panel lateral derecho deslizante. |
| Paneles              | Lo que en móvil es hoja inferior aquí es panel lateral derecho de 400–480 px (o diálogo centrado para confirmaciones), con acciones fijas al pie.                              |
| Rejillas de tarjetas | 2 columnas en vertical, 3 en horizontal; mismas alturas por fila.                                                                                                              |
| Filtros              | Fila de chips desplazable bajo la cabecera; filtros avanzados en panel lateral. Búsqueda visible si la vista la tiene.                                                         |
| Tablas               | Desde 600 px si aportan; columnas secundarias se ocultan por contenedor. Sin scroll horizontal de página nunca.                                                                |
| Gráficas             | Alto 240–300 px, leyenda arriba, ejes compactos con moneda, 4–6 marcas.                                                                                                        |

## Inicio

- Horizontal: tablero de 12 columnas. Principal (8): tarjeta de saldo grande, gráfica de flujo del periodo de al menos 320 px con ejes y leyenda, y movimientos recientes en tabla compacta de 4 columnas (fecha, concepto con icono de categoría, cuenta, importe). Lateral persistente (4): indicadores apilados en lista con mini barras, presupuestos del mes con barras, próximos pagos y quién me debe. Sin carrusel y sin hojas para el contenido.
- Vertical: cabecera con saldo y cuatro indicadores en una fila de mosaicos cuadrados; gráfica ancha; debajo, rejilla de 2 columnas de widgets (recientes | presupuestos; próximos | personas). Sin carrusel ni filas de lista móvil.

## Movimientos

- Horizontal: tres zonas como Mail de iPad. Barra lateral de filtros persistente de unos 240 px (a partir de 1180 px; entre 1024 y 1179 px se pliega a un riel de iconos de 44 px —periodo, tipo, cuenta y categoría— y cada icono abre su filtro en un popover, para dar ancho a la lista) (periodo, tipo, cuentas y categorías como listas con checks), lista central agrupada por día con filas densas de dos líneas y columnas alineadas (importe a la derecha; cuenta y categoría en la segunda línea) y panel de detalle persistente de unos 380 px con el movimiento seleccionado o, sin selección, el resumen del periodo. Acciones: editar, duplicar, eliminar. Selección con ↑/↓ y foco visible; lista con `aria-selected`; detalle como región con `aria-label`.
- Vertical: banda de resumen del periodo arriba (ingresos, gastos, neto), lista a ancho completo, fila de segmentados más botón Filtros que abre un popover anclado (no hoja inferior). Al tocar un movimiento se abre un panel lateral derecho de 420 px.

## Inicio: Explorar

- Indicadores en rejilla densa: 4 por fila en horizontal y 3 en vertical (al personalizar vuelve la rejilla de edición). Sin carrusel: todos los widgets del tablero en rejilla de 3 columnas (horizontal) o 2 (vertical).
- Horizontal: fila superior con comparativos y recientes; vertical: widgets arriba y comparativos con recientes debajo.
- Filtros: popover anclado al botón Filtros. Personalizar: panel lateral de 420 px; en horizontal el contenido cede el ancho (sin velo), en vertical lleva velo y Esc cierra.

## Cuentas

- Horizontal: banda superior (saldo total e indicadores), lista maestra de 22 rem agrupada por tipo con subtotal y detalle persistente a la derecha: saldo grande, gráfica de saldo reciente, tabla de últimos movimientos y acciones (abonar, ver extracto). Se elige la primera cuenta al entrar y la selección se conserva al rotar.
- Vertical: rejilla de tarjetas de cuenta en 2 columnas por tipo (con barra de uso del cupo en tarjetas de crédito) y panel lateral de 420 px al tocar.

## Calendario

- Horizontal: mes grande a la izquierda con ingresos y gastos compactados en cada celda y marca de corte o pago de tarjeta; agenda del día seleccionado persistente a la derecha (resumen del día, movimientos, obligaciones, recurrentes).
- Vertical: mes alto arriba y agenda debajo. Barra propia: flechas, título, Hoy, segmentado de vistas e ir a fecha. Las vistas día, semana y año reutilizan sus cuerpos.

## Personas y deudas

- Horizontal: lista de personas con saldo (22 rem) y ficha persistente: tres saldos, tabla de deudas con pendiente, progreso de cuotas, historial de abonos y botón Abonar.
- Vertical: lista completa con estado de pago en columna y la ficha en panel lateral de 420 px.

## Patrimonio

- Horizontal: columna izquierda de 21 rem con patrimonio neto, composición (anillo y leyenda) y costo contra valor; columna derecha con tabla de activos (la columna de costo aparece desde 1180 px) y detalle persistente debajo.
- Vertical: resumen arriba, composición y costo contra valor en dos columnas, tabla de activos a lo ancho y detalle en panel lateral de 420 px.

## Calendario: ajustes

- Agenda de 20 rem; celdas de 6,5 rem con importes compactos de 13 px; las celdas de otros meses usan `text-muted-foreground`, sin bajar la opacidad. El nombre accesible de cada celda empieza por el texto visible (día e importes). Bajo la agenda, «Próximos 7 días» con importes y cortes o pagos de tarjeta.

## Planificación

- Horizontal: navegación lateral de secciones (Presupuestos, Metas, Simulador, Escenarios; solo iconos entre 1024 y 1179 px). Presupuestos como tabla con barras de progreso en línea y detalle persistente de 19–21 rem con edición; Metas en rejilla de 3 tarjetas con anillo de progreso; Simulador con objetivo arriba, formulario a la izquierda y métricas con gráficas a la derecha; Escenarios con comparación a la izquierda y gráfica de 360 px.
- Vertical: segmentado de secciones arriba, contenido a ancho completo y detalle del presupuesto en panel lateral de 420 px.

## Reportes

- Horizontal: panel lateral de filtros persistente (periodo, exportar) y lienzo con flujo neto, tres indicadores, gráficas de 320 px en rejilla de 2 columnas y tabla de detalle. El explorador lleva su propio panel de filtros y cada vista muestra gráfica y tabla de datos lado a lado (vista ancha) o apiladas.
- Vertical: filtros en popover anclado, gráficas apiladas a ancho completo y tabla debajo.

## Notificaciones

- Horizontal: estilo Mail con estado y categorías a la izquierda, lista central agrupada por día y lectura persistente a la derecha.
- Vertical: barra con segmentado de estado y selector de categoría, lista a lo ancho y lectura en panel lateral de 420 px.

## Formulario de movimiento

- Horizontal: diálogo ancho (máx. 62 rem) de dos columnas. Izquierda: tipo, importe grande, fecha y hora, cuenta y categorías en rejilla visible. Derecha: contraparte, financiación, cuotas, recurrencia y notas. Barra de acciones fija al pie.
- Vertical: panel lateral de 520 px de una columna con secciones «Importe y categoría» y «Detalles». Mismas validaciones y campos de crédito editables.

## Preferencias

- Horizontal: lista de secciones a la izquierda (con perfil) y la sección abierta a la derecha con controles directos (segmentados, selectores) y vista previa viva del tema. Sin hojas.
- Vertical: lista estrecha de iconos con texto (solo icono bajo 768 px) y la sección a la derecha.

## Administración

- Horizontal: navegación lateral, tablas densas y ficha persistente a la derecha; el selector de permisos usa dos columnas.
- Vertical: menú de secciones, tabla a ancho completo y ficha en panel lateral de 420 px con velo, Esc y botón de cerrar.

## Acceso

- Horizontal: dos paneles, marca a la izquierda y formulario a la derecha.
- Vertical: tarjeta centrada ancha con la marca arriba.

## Paleta, bienvenida y páginas de estado

- Paleta de comandos: diálogo centrado ancho; en horizontal con vista previa del comando activo.
- Bienvenida beta y reporte de problema: diálogo centrado, nunca hoja inferior. Selector de organización: popover anclado.
- No encontrada, sin acceso y sin sección: tarjeta centrada de hasta 34 rem con icono y título grandes.

## Reglas

- Solo tableta: no cambiar el aspecto en móvil (< 600) ni en escritorio (≥ 1280). Usar la composición `dispositivos/<vista>-tableta.*` o la variante `tableta:`.
- No quitar funciones, permisos, traducciones ni acciones.
- Solo tokens; sin comentarios en el código; i18n en los 4 idiomas.
- En Tailwind 4 `max-[Npx]` es exclusivo (`width < N`): para los cortes de dispositivo usar `max-[599.98px]` y `max-[1023.98px]`, y las variantes `tableta:`, `hoja:` y `expandido:` en lugar de cortes a 1280 px, o el viewport de 599, 1023 y 1279 px cae en el diseño equivocado.
- Las tablas se usan desde 600 px: la administración muestra tablas densas en tableta (la lista de filas queda solo en móvil, < 600).
