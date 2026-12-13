# Guía visual de tableta

Objetivo: que cada vista en tableta (`Pantalla.dispositivo() === 'tableta'`, de 600 a 1279 px) hable el mismo idioma que el móvil ya cerrado ([guia-movil.md](guia-movil.md)) pero aproveche el ancho: dos columnas, lista y detalle, paneles laterales en lugar de hojas a pantalla completa.

## Tamaños de revisión

600 × 960, 768 × 1024 y 820 × 1180 en vertical; 1024 × 768 y 1180 × 820 en horizontal; 1279 × 800 como borde superior. Claro, oscuro y un tema propio (arena).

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
| Tablas               | Solo en horizontal y si aportan; en vertical se usan filas de lista. Sin scroll horizontal de página nunca.                                                                    |
| Gráficas             | Alto 240–300 px, leyenda arriba, ejes compactos con moneda, 4–6 marcas.                                                                                                        |

## Reglas

- Solo tableta: no cambiar el aspecto en móvil (< 600) ni en escritorio (≥ 1280). Usar la composición `dispositivos/<vista>-tableta.*` o variantes `min-[600px]:max-[1279px]:`.
- No quitar funciones, permisos, traducciones ni acciones.
- Solo tokens; sin comentarios en el código; i18n en los 4 idiomas.
- En Tailwind 4 `max-[Npx]` es exclusivo (`width < N`): para los cortes de dispositivo usar `max-[599.98px]`, `max-[1023.98px]` y `max-[1279.98px]`, o el viewport de 599, 1023 y 1279 px cae en el diseño equivocado.
- Tablas solo desde 1280 px: en tableta (vertical y horizontal) la administración usa filas de lista con detalle en panel lateral.
