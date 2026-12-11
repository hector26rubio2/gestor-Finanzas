# Guía visual móvil

Objetivo: que cada vista móvil (`Pantalla.dispositivo() === 'movil'`, menos de 600 px) se vea como [maqueta-movil.png](maqueta-movil.png). Las referencias `ref-01…08` y `ref-27…30` dan el tono: app nativa de finanzas, color con intención, tarjetas suaves, nada de tablas.

## Base

- Acento violeta `--accent` (#6234e0 claro, #a78bfa oscuro). Héroe con degradado `bg-hero` y sombra `shadow-hero`.
- Superficies: fondo `bg-background` lavanda muy claro, tarjetas `bg-card rounded-card shadow-card` **sin borde** (el borde solo en controles y en tablas). Radio base 14 px.
- Tipografía: títulos de sección `text-base font-bold`; cifras `tabular-nums font-bold`; secundarios `text-xs text-muted-foreground`.
- Moneda: siempre `store.money()` o `dinero()`; en ejes de gráficas el formato compacto con la misma moneda (nada de `$` suelto si la moneda es COP).
- Márgenes de página: `px-4`, separación entre bloques `gap-4`. Nada de filas vacías arriba: la primera cosa visible es contenido.
- Táctil: todo control tocable mide al menos 44 × 44 px.

## Componentes

| Pieza                             | Cómo se ve                                                                                                                                                                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cabecera de la app                | Logo, título de la vista y, a la derecha, la campana y como mucho **una** acción de la vista (icono «+», descarga…). No hay filas propias solo para un botón.                                                                           |
| Barra inferior                    | 4 accesos + «Más». Activo: icono y texto en `text-primary` con pastilla `bg-accent` detrás del icono.                                                                                                                                   |
| Botón flotante                    | Circular, `bg-primary`, sombra, 56 px, sobre la barra inferior con margen; las listas reservan espacio al final para que nunca tape importes.                                                                                           |
| Tarjeta destacada                 | Degradado violeta, cifra grande blanca, ojo para ocultar, forma decorativa suave en la esquina (círculo translúcido).                                                                                                                   |
| Indicadores                       | Cuadrícula de 2. Tarjeta tintada por tono (`bg-success-soft`, `bg-danger-soft`…), icono en círculo del mismo tono, etiqueta, cifra y pista («Este mes»).                                                                                |
| Pestañas de la vista (segmentado) | Un solo estilo: contenedor `bg-card` con borde fino, activo `bg-primary text-primary-foreground` redondeado. Mismo estilo en todas las vistas.                                                                                          |
| Chips de filtro                   | Píldora `rounded-full`, activo `bg-accent text-primary border-primary`, fila desplazable horizontal sin barra visible. El chip de periodo («Dic 2026 ▾») es el primero de la fila.                                                      |
| Chips de estado                   | Píldora `rounded-full` pequeña tintada (Pendiente, Vencida, Al día, Activo).                                                                                                                                                            |
| Filas de lista                    | Icono 40 px en cuadrado redondeado tintado con el color de la categoría; descripción en una línea (truncada), secundaria debajo; importe a la derecha con color (+ verde, − rojo). Separadores finos entre filas dentro de una tarjeta. |
| Encabezado de sección             | Título a la izquierda y «Ver todos ›» o «+» a la derecha en `text-primary`.                                                                                                                                                             |
| Grupos por día                    | Rótulo pequeño en `text-muted-foreground` («Hoy · 21 de enero»), sin chevron ni caja propia; total del día opcional a la derecha.                                                                                                       |
| Barras de progreso                | Pista `bg-muted`, relleno del color de la categoría o `bg-primary`; porcentaje a la derecha.                                                                                                                                            |
| Gráficas                          | Dentro de tarjeta sin borde, título y enlace, alto 180–220 px, línea con área degradada violeta; leyenda arriba, ejes discretos.                                                                                                        |
| Carrusel                          | Solo para piezas del mismo tipo (tarjetas, gráficas). Puntos debajo; sin flechas en táctil.                                                                                                                                             |
| Hojas                             | Hoja inferior con asa, título y cierre; acciones fijas abajo (primaria a la derecha, ancho completo en móvil).                                                                                                                          |
| Estados vacíos                    | Icono en círculo tintado, título corto, texto de ayuda y acción si aplica; dentro de la tarjeta de su bloque.                                                                                                                           |
| Carga                             | Esqueletos con la forma del contenido final.                                                                                                                                                                                            |
| Paginación                        | Botones de 44 px o «Cargar más» a ancho completo.                                                                                                                                                                                       |

## Reglas

- No quitar funciones, permisos, traducciones ni acciones: lo secundario se mueve a hojas o a «Más».
- Sin `@media` dentro de un diseño de dispositivo; los cambios de un componente compartido no deben romper tableta, escritorio ni ultrawide (revisar 820 y 1440 tras cada cambio compartido).
- Claro, oscuro y tema propio: solo tokens, nunca colores fijos salvo los de categoría o tarjeta.
- Sin comentarios en el código.
