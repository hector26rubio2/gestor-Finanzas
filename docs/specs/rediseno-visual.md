# Rediseño visual por dispositivo

Referencias: [maqueta móvil](rediseno/maqueta-movil.png) (12 vistas + Inicio oscuro) y [maqueta ultrawide](rediseno/maqueta-ultrawide.png) (Inicio). Son conceptos con datos ilustrativos: se copia el lenguaje visual y la composición, no los datos ni las funciones que no existen.

## Objetivo

Que cada vista de la aplicación se vea con el estilo de las maquetas y tenga una composición propia en cada uno de los cuatro modos, aprovechando el espacio de cada dispositivo. El núcleo no cambia: datos, permisos, API, filtros, personalización del tablero, tasas de cambio, importación, i18n en 4 idiomas y accesibilidad se conservan.

## Decisiones

| Tema                | Decisión                                                                                                                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Color               | El violeta de la maqueta pasa a ser el tema por defecto. La personalización de acento y temas propios se mantiene: degradados, tarjetas destacadas y estados activos derivan del acento elegido. Claro y oscuro se mantienen. |
| Barra móvil         | 4 accesos: Inicio, Movimientos, Cuentas, Más. Calendario y el resto de secciones viven en Más. Solo se muestran las secciones que el permiso de la persona permite.                                                           |
| Tablet y escritorio | No tienen maqueta; se derivan de las dos referencias con las reglas de esta especificación y se validan con capturas por vista.                                                                                               |
| Entrega             | Por tandas a `main`, cada una verificada con la suite completa y el despliegue en verde.                                                                                                                                      |

## Modos

`Pantalla` (`src/app/ui/pantalla/pantalla.ts`) agrega la clase `ultra` (≥1920px). Los modos de diseño son:

| Modo       | Clase             | Ancho     | Navegación                                                                                                                 | Composición                                                                                                                 |
| ---------- | ----------------- | --------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Móvil      | `compacto`        | <600      | Cabecera con logo, título y campana; barra inferior de 4 accesos                                                           | Una columna, tarjeta destacada arriba, listas densas agrupadas por día, acciones al alcance del pulgar                      |
| Tablet     | `medio`, `amplio` | 600–1279  | Riel lateral de iconos con etiqueta al expandir                                                                            | Dos columnas; el detalle abre en panel lateral                                                                              |
| Escritorio | `expandido`       | 1280–1919 | Barra lateral con nombre de sección y perfil abajo; cabecera con selector de espacio, búsqueda global y «Nuevo movimiento» | Indicadores arriba, contenido principal en 2–3 columnas                                                                     |
| Ultrawide  | `ultra`           | ≥1920     | Igual que escritorio                                                                                                       | Escritorio + panel derecho fijo de contexto (cuentas y tarjetas, próximos pagos, metas) y más columnas útiles en cada vista |

Las reglas CSS usan los mismos cortes que `CORTES_DE_PANTALLA`; no se introducen cortes nuevos fuera de esa constante.

## Lenguaje visual

- **Tarjeta destacada**: degradado del acento con cifra principal grande, etiqueta y acción secundaria (mostrar/ocultar cifras). Se usa para Saldo total (Inicio), Patrimonio neto y la tarjeta de crédito.
- **Indicador**: tarjeta blanca con icono en pastilla de color, etiqueta, cifra y, en escritorio y ultrawide, una minigráfica de tendencia.
- **Fila de movimiento**: icono de categoría en pastilla, descripción y categoría en dos líneas, importe alineado a la derecha en verde o rojo con signo. En móvil las filas se agrupan por día con encabezado («Hoy · 21 de enero»).
- **Chips**: filtros como chips redondeados con el activo relleno del acento; estados (Pendiente, Vencida, Al día, Confirmado, Activo, Programado) como etiquetas suaves de color semántico.
- **Pestañas segmentadas**: control de dos o tres opciones con la activa rellena (Personas, Planificación, Notificaciones, Reportes).
- **Barras de progreso**: presupuestos y metas con barra redondeada, cifra «gastado / límite» y porcentaje.
- **Superficies**: fondo gris muy claro, tarjetas blancas con radio amplio y sombra suave; en oscuro, fondo casi negro y tarjetas grafito.
- **Avatares**: iniciales en círculo de color para personas y miembros.

Los tokens nuevos (degradado, sombras, radios, colores semánticos suaves) se definen como variables CSS derivadas del acento en `src/app/core/state/theme.ts` y `src/styles.css`, para que la personalización del tema los mueva.

## Vistas

Para cada vista: móvil según la maqueta; ultrawide según el patrón de la maqueta de Inicio; tablet y escritorio derivados.

1. **Inicio**: tarjeta Saldo total, indicadores Ingresos y Gastos del mes, Tendencia mensual, Movimientos recientes. Escritorio: 4 indicadores con minigráfica, Flujo de dinero, Gastos por categoría y Últimos movimientos en tabla. Ultrawide: más el panel derecho. Resumen, Explorar y la personalización del tablero se conservan con el nuevo estilo.
2. **Movimientos**: búsqueda, chips de periodo y categoría, lista agrupada por día. Tablet y escritorio: tabla con icono de categoría y estado; el detalle abre en panel lateral. Ultrawide: tabla más panel de resumen del periodo.
3. **Cuentas y tarjetas**: lista de cuentas con icono de banco y saldo; tarjeta de crédito visual con deuda actual y crédito disponible. Escritorio y ultrawide: cuentas y tarjetas en columnas paralelas.
4. **Calendario**: mes con día seleccionado resaltado y puntos por día; Próximas obligaciones debajo en móvil, al lado desde tablet amplio.
5. **Personas y deudas**: pestañas Personas / Me deben / Debo; filas con avatar, relación, chip de estado e importe.
6. **Patrimonio**: tarjeta Patrimonio neto, dona de activos con leyenda y porcentaje, lista Mis inversiones con rendimiento.
7. **Planificación**: pestañas Presupuesto / Metas de ahorro; barras de progreso por categoría y por meta.
8. **Reportes**: chips de rango, barras Ingresos vs. gastos, botón Exportar reporte.
9. **Notificaciones**: pestañas No leídas / Todas; avisos agrupados por día con icono, título, detalle y hora; punto de no leído.
10. **Administración**: selector de organización, miembros con avatar, rol y chip Activo; el resto de secciones de administración con el mismo estilo.
11. **Preferencias**: perfil arriba, filas de ajustes con icono (Idioma, Tema con selector Claro/Oscuro/Sistema, Moneda).
12. **Oscuro**: todas las vistas, con Inicio como referencia.

## Restricciones

- Sin comentarios en el código.
- No se elimina ninguna función, permiso ni ruta. Lo que la maqueta no muestra se viste con el nuevo estilo y se ubica donde corresponda.
- Textos nuevos en los 4 idiomas (`pnpm i18n:check`).
- WCAG 2.2 AA: contraste en claro y oscuro, objetivos táctiles de 44px, foco visible, navegación por teclado.
- Sin desbordamiento horizontal en ningún modo.

## Criterio de terminado por tanda

- `pnpm lint`, `format:check`, `i18n:check`, `test:atlas`, `test:scripts`, `test`, `build` en verde.
- `test:ui`, `test:permisos` y `test:a11y` en verde contra un servidor propio (`UI_TEST_URL`).
- `node scripts/responsive-audit.mjs` en verde en 390, 768, 1440, 1920 y 3440.
- Capturas de cada vista de la tanda en 390, 768, 1440 y 2560, claro y oscuro, revisadas contra las maquetas.
- Despliegue de GitHub Pages en verde.

## Tickets

| Tanda | Ticket                                     | Alcance                                                                                                                                                                                                                 |
| ----- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A     | A1 Base visual                             | Tokens y tema violeta por defecto derivado del acento; `Pantalla` con `ultra`; armazón por modo (barra inferior de 4 + hoja Más, riel tablet, barra lateral y cabecera de escritorio con búsqueda y «Nuevo movimiento») |
| A     | A2 Componentes                             | Tarjeta destacada, indicador con minigráfica, fila de movimiento agrupable, chips de filtro y de estado, pestañas segmentadas, barra de progreso, avatar, panel derecho de ultrawide                                    |
| A     | A3 Inicio                                  | Inicio en los 4 modos, con Resumen, Explorar y personalización                                                                                                                                                          |
| B     | B1 Movimientos                             | Lista, tabla, filtros y detalle                                                                                                                                                                                         |
| B     | B2 Cuentas y tarjetas                      | Cuentas, tarjeta visual y detalle                                                                                                                                                                                       |
| B     | B3 Calendario                              | Mes, día seleccionado y obligaciones                                                                                                                                                                                    |
| C     | C1 Personas y deudas                       |                                                                                                                                                                                                                         |
| C     | C2 Patrimonio                              |                                                                                                                                                                                                                         |
| C     | C3 Planificación                           |                                                                                                                                                                                                                         |
| D     | D1 Reportes                                |                                                                                                                                                                                                                         |
| D     | D2 Notificaciones                          |                                                                                                                                                                                                                         |
| D     | D3 Administración                          |                                                                                                                                                                                                                         |
| D     | D4 Preferencias y revisión final en oscuro |                                                                                                                                                                                                                         |
