# Rediseño por dispositivo

Reemplaza el enfoque de [rediseno-visual.md](rediseno-visual.md). Aquel rediseño vistió las vistas existentes y las reacomodó por ancho: el resultado sigue siendo la misma pantalla con filtros, franjas de indicadores, tablas y gráficas apiladas. Eso no es lo que se pidió.

## Qué se pide

Cada vista tiene **cuatro diseños propios**, uno por dispositivo, pensados desde cero para ese dispositivo. No es una plantilla que se reacomoda con CSS: es una composición distinta, con componentes distintos donde haga falta.

| Dispositivo | `Pantalla.tamano` | Se siente como                             | Referencias                                    |
| ----------- | ----------------- | ------------------------------------------ | ---------------------------------------------- |
| Móvil       | `compacto`        | App nativa de finanzas                     | ref-01…08, ref-27…30, maqueta-movil.png        |
| Tableta     | `medio`, `amplio` | App de tableta: dos paneles, gestos        | ref-04, ref-28 (escaladas) y maqueta-movil.png |
| Escritorio  | `expandido`       | Aplicación de escritorio, densa y ordenada | ref-10, ref-11, ref-12, ref-15, ref-16, ref-21 |
| Ultrawide   | `ultra`           | Terminal de datos: muchos paneles a la vez | ref-13, ref-14, ref-22…26, maqueta-ultrawide   |

Las referencias están en [rediseno/referencias](rediseno/referencias/) (`ref-01.png` … `ref-30.png`) y son las que la persona le pasó a Codex. Se copia su lenguaje y su forma de aprovechar cada pantalla, no sus datos.

El núcleo no cambia: datos, permisos, API, i18n en 4 idiomas, tasas de cambio, importación, personalización y accesibilidad. Ninguna función desaparece: en móvil lo secundario se mueve a hojas, pestañas o «Ver más», nunca se pierde.

## Arquitectura

```
src/app/<vista>/
  <vista>.ts                 contenedor: elige el diseño por dispositivo
  <vista>-fachada.ts         estado, datos y acciones de la vista (una sola fuente)
  dispositivos/
    <vista>-movil.ts|html
    <vista>-tableta.ts|html
    <vista>-escritorio.ts|html
    <vista>-ultra.ts|html
```

- `Pantalla.dispositivo()` devuelve `'movil' | 'tableta' | 'escritorio' | 'ultra'` (`dispositivoDe(tamano)`).
- El contenedor hace `@switch (pantalla.dispositivo())` y cada caso carga su diseño con `@defer (on immediate)`, así cada diseño es un chunk propio y el bundle inicial no crece.
- La fachada (`@Injectable()` provista en el contenedor) contiene todo lo que hoy vive en el componente de la vista: señales, consultas, filtros, acciones. Los cuatro diseños la inyectan; ninguno duplica lógica ni llama a la API por su cuenta.
- Las pruebas de lógica existentes se mueven a la fachada. Cada diseño tiene una prueba de render que monta el contenedor en su dispositivo y comprueba sus bloques propios (`data-slot`).
- Cero reglas `@media` o clases de modo para reacomodar dentro de un diseño: si un diseño necesita otra composición, es otro diseño.

## Componentes base nuevos (`src/app/ui`)

- **`fin-carrusel-paginas`**: páginas a ancho completo con `scroll-snap`, deslizar con el dedo, puntos indicadores debajo, flechas solo con puntero fino, teclado (flechas) y `aria-roledescription="carrusel"`. Sirve para gráficas, tarjetas y cuentas en móvil y tableta.
- **`fin-selector-periodo`**: un solo chip compacto («Dic 2026 ▾») que abre una hoja inferior en móvil y un popover en escritorio con granularidad (día, semana, mes, año) y rango. Sustituye a las filas de botones de periodo que hoy ocupan media pantalla en móvil.
- **`fin-hoja`**: hoja inferior con asa para móvil (filtros, detalle, acciones secundarias).

## Reglas por dispositivo

**Móvil**

- Cabecera de la app, una tarjeta destacada arriba y contenido corto. Nada de tablas: listas con filas de icono, texto en dos líneas e importe.
- Filtros: un chip de periodo y, como mucho, una fila de chips desplazable. Todo lo demás en una hoja de filtros.
- Varias gráficas o tarjetas del mismo tipo van en `fin-carrusel-paginas`, no apiladas.
- Indicadores en cuadrícula de 2 tarjetas pequeñas.
- Acción principal en el botón flotante o al alcance del pulgar.

**Tableta**

- Dos paneles: lista o resumen a la izquierda y detalle o gráficas a la derecha. Carruseles donde el contenido se repite.
- Riel de navegación. Hojas laterales para filtros y detalle.

**Escritorio**

- Aplicación de escritorio: fila de indicadores con minigráfica, rejilla de tarjetas de 12 columnas, tablas densas con avatar, chips de estado y barras de progreso (ref-16, ref-17, ref-21), filtros en barra de herramientas sobre la tabla.
- Nada de bloques a ancho completo con mucho aire: la información cabe en la primera pantalla sin hacer scroll largo.

**Ultrawide**

- Varios paneles a la vez que en escritorio exigirían navegar: lista + detalle + contexto en columnas, gráficas grandes al lado de tablas, panel derecho fijo. Sin espacios vacíos.

## Vistas

| Vista              | Móvil                                                                                                                                                                           | Tableta                                                                                    | Escritorio                                                                                                                                                 | Ultrawide                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Inicio             | Tarjeta Saldo total, 2 indicadores, chip de periodo, carrusel de gráficas (tendencia, categorías, flujo), movimientos recientes agrupados por día                               | Saldo + indicadores arriba; carrusel de gráficas a la izquierda y movimientos a la derecha | 4 indicadores con minigráfica; flujo de dinero grande + gastos por categoría; últimos movimientos en tabla; Resumen/Explorar/personalización como pestañas | Escritorio + columna de cuentas y tarjetas, próximos pagos y presupuestos; gráficas a la vez |
| Movimientos        | Buscador, chip de periodo, chips de categoría desplazables, lista agrupada por día, hoja de filtros                                                                             | Lista a la izquierda, detalle a la derecha                                                 | Barra de herramientas + tabla densa con icono, chip de estado, importe con color; detalle en panel lateral                                                 | Tabla + detalle fijo + resumen del periodo                                                   |
| Cuentas y tarjetas | Carrusel de tarjetas de crédito visuales, carrusel o lista corta de cuentas, detalle en hoja                                                                                    | Carrusel de tarjetas arriba, cuentas a la izquierda y detalle a la derecha                 | Cuentas y tarjetas en columnas, gráficas de saldo y gasto, tabla de movimientos de la seleccionada                                                         | Cuentas, tarjetas, detalle y movimientos a la vez                                            |
| Calendario         | Mes compacto con puntos y lista del día debajo                                                                                                                                  | Mes a la izquierda, obligaciones a la derecha                                              | Mes grande + obligaciones + recurrentes                                                                                                                    | Mes + semana + obligaciones + detalle                                                        |
| Personas y deudas  | Pestañas Personas/Me deben/Debo, filas con avatar y chip                                                                                                                        | Lista + detalle de la persona                                                              | Tabla con avatar, saldo, chip y acciones + gráfica                                                                                                         | Lista + detalle + historial                                                                  |
| Patrimonio         | Tarjeta Patrimonio neto, dona con leyenda, Mis inversiones                                                                                                                      | Dona + lista en dos paneles                                                                | Indicadores, dona, costo vs. valor, tabla                                                                                                                  | Todo en paneles sin repetir gráficas                                                         |
| Planificación      | Pestañas Presupuesto/Metas, barras por categoría; simulador en hoja                                                                                                             | Presupuestos + metas en dos paneles                                                        | Rejilla de presupuestos con barras + simulador al lado                                                                                                     | Presupuestos, metas y simulador a la vez                                                     |
| Reportes           | Chip de rango, carrusel de reportes, Exportar                                                                                                                                   | Carrusel + detalle                                                                         | Rejilla de gráficas con filtros en barra                                                                                                                   | Rejilla amplia de reportes                                                                   |
| Notificaciones     | No leídas/Todas, avisos por día con icono, hora y punto                                                                                                                         | Lista + detalle del aviso                                                                  | Bandeja tipo correo: lista + detalle + filtros                                                                                                             | Bandeja + detalle + contexto                                                                 |
| Administración     | Selector de organización, filas de miembro (avatar, correo, chips de rol y estado), secciones en lista; ficha, roles, organizaciones y auditoría como filas con hoja de detalle | Lista + detalle del miembro                                                                | Consola de administración: tabla de usuarios con avatar, rol, estado, actividad y acciones (ref-16…18), secciones en pestañas                              | Tabla + ficha del usuario (organización, rol, acceso)                                        |
| Preferencias       | Perfil arriba, filas de ajustes con icono, Tema Claro/Oscuro/Sistema                                                                                                            | Secciones a la izquierda, ajustes a la derecha                                             | Ajustes en dos columnas con vista previa del tema                                                                                                          | Ajustes + estudio de temas en vivo                                                           |

## Entrega

1. **Base**: `Pantalla.dispositivo`, `fin-carrusel-paginas`, `fin-selector-periodo`, `fin-hoja`.
2. **Piloto**: Inicio, Movimientos y Cuentas en los 4 diseños. Se publica y la persona lo valida antes de seguir.
3. **Resto**, en paralelo por vista: Calendario, Personas, Patrimonio, Planificación, Reportes, Notificaciones, Administración, Preferencias.

## Terminado por vista

- Los 4 diseños existen como componentes propios y la fachada concentra la lógica.
- Capturas con datos en 390, 820, 1440 y 2560, claro y oscuro, comparadas con las referencias de su dispositivo.
- `pnpm lint`, `format:check`, `i18n:check`, `test:atlas`, `test:scripts`, `test`, `build` sin aviso de presupuesto; `test:ui`, `test:permisos`, `test:a11y` y `responsive-audit` contra un servidor propio.
- Sin comentarios en el código. WCAG 2.2 AA, táctiles de 44px, sin desbordamiento horizontal.
