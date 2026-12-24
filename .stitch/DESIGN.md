---
name: Gestor Finanzas
colors:
  primary: '#6234E0'
  on-primary: '#FFFFFF'
  primary-container: '#EFEAFD'
  secondary: '#D97706'
  background: '#F6F5FB'
  on-background: '#1E1B2E'
  surface: '#FFFFFF'
  on-surface: '#1E1B2E'
  surface-container: '#F1F0F7'
  outline: '#85829A'
  outline-variant: '#E2E0EB'
  on-surface-variant: '#5D5A72'
  error: '#BE123C'
  warning: '#A55A05'
  success: '#047857'
typography:
  body:
    fontFamily: Public Sans
    fontSize: 14px
  headline:
    fontFamily: Public Sans
    fontSize: 28px
rounded:
  DEFAULT: 14px
spacing:
  unit: 4px
---

# Design System: Gestor Finanzas

Extracción local de Angular, Spartan/Tailwind y tokens; no se enviaron pantallas, código ni datos financieros a servicios externos. Los colores YAML son la referencia de fábrica clara, **no** una paleta obligatoria. La implementación es la autoridad; las metas de diseño de este documento no son certificación visual.

## 1. Tema visual y atmósfera

Un espacio de trabajo financiero sobrio y preciso. La protagonista es la información: montos completos, moneda, periodo y significado económico. Fondo tenue, superficies diferenciadas con bordes delgados, sombras discretas y agrupaciones visuales según la tarea. Evitar una cuadrícula de tarjetas repetitivas.

La experiencia conserva la identidad en móvil, tableta, escritorio y ultrawide. Al reducir ancho, cambiar composición y navegación, no los datos o acciones disponibles. Priorizar lectura y recorrido por encima de decoración.

## 2. Paleta y roles

Los roles se toman de `src/styles.css`, `src/spartan.css` y `src/app/core/state/theme.ts`; las opciones de usuario reemplazan variables en tiempo de ejecución. No fijar hexadecimales en componentes ni asumir violeta.

| Rol y token                       | Claro   | Oscuro  | Océano  | Arena   | Baya    |
| --------------------------------- | ------- | ------- | ------- | ------- | ------- |
| Fondo `--bg`                      | #F6F5FB | #0D0C14 | #071827 | #F5F0E8 | #1B1020 |
| Navegación `--nav`                | #FFFFFF | #12111A | #0A2033 | #EEE5D8 | #25132B |
| Superficie `--surface`            | #FFFFFF | #1A1924 | #102A40 | #FFFAF2 | #301A37 |
| Panel `--panel`                   | #F1F0F7 | #211F2D | #16374F | #F7EFE4 | #382043 |
| Texto principal `--text`          | #1E1B2E | #F2F1F8 | #EDF7FF | #322A22 | #FFF4FF |
| Texto secundario `--muted`        | #5D5A72 | #A8A6BD | #9CB5C9 | #65594D | #C8AECA |
| Separador `--line`                | #E2E0EB | #2D2B3B | #28465E | #DFD2C1 | #54345B |
| Borde de control `--control-line` | #85829A | #72708A | #63899E | #8F7F6D | #946F9C |
| Interactivo `--accent`            | #6234E0 | #A78BFA | #38BDF8 | #92441F | #F0ABFC |
| Acento suave `--accent-soft`      | #EFEAFD | #2A2250 | #123C52 | #F2DFCF | #4A2352 |
| Texto CTA `--accent-contrast`     | #FFFFFF | #1B1038 | #03202D | #FFFFFF | #2A0D2F |
| Éxito `--success`                 | #047857 | #51D3A9 | #5EEAD4 | #39745C | #6EE7B7 |
| Advertencia `--warning`           | #A55A05 | #E0A94A | #E0A94A | #8B6526 | #E0A94A |
| Error `--danger`                  | #BE123C | #FB7185 | #FB7185 | #A8323C | #FB7185 |

Los estados suaves usan mezcla del token funcional con la superficie. El hero utiliza `--hero-from` y `--hero-to`, no colores locales. Spartan traduce roles a `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `bg-primary`, `text-primary-foreground`, `border-border`, `text-destructive`. La selección también necesita forma, subrayado o marcador y estado accesible. Positivo/negativo, alerta y reversión no se identifican por color solamente.

## 3. Tipografía

Public Sans con respaldo system-ui/sans-serif, modificable por preferencias; `--display` hereda `--font`. H1 workspace escritorio 22–28 px (clamp), un solo encabezado semántico por página. En móvil/tableta, el título puede ser visualmente oculto si ya existe el título de barra; mantenerlo accesible. H2 para secciones; H3 solo dentro de su H2. No elegir niveles por tamaño visual.

- Título de sección: 16–20 px, semibold, alineado a su grupo.
- Cuerpo: 14–16 px; texto de apoyo/etiqueta: 12–14 px legibles. Los tamaños son criterios de composición, no un token rígido universal.
- Importes: numerales tabulares, signos y divisa juntos; evitar truncar cifras, y no mezclar COP/USD.
- Fecha completa localizada (UTC para día calendario) en registros independientes; fecha corta contextual donde el año/periodo ya se entiende; fecha-hora localizada en auditoría. ISO solo para máquina, formulario/valor interno o atributo datetime.
- Mantener texto ampliable, líneas de descripción con envoltura y jerarquía sin color únicamente.

## 4. Componentes

- Botones Spartan: principal para acción de confirmación; outline para secundaria, ghost para herramientas; icono con etiqueta accesible. Objetivo 44×44 px para táctil, foco visible 2 px, estados deshabilitados distinguibles. Radio base variable 14 px; pequeño 0.375×, mediano 0.625×, grande 1× y tarjeta 16 px de fábrica (radio +2).
- Superficies: fondo y borde del tema, sombra `--elevation-card` discreta; el realce hero se reserva para saldo/resumen, no todos los paneles. Evitar sombra y borde en cada caja anidada.
- Navegación: sidebar agrupada y colapsable; barra táctil inferior de 64 px más safe area en móvil, columnas según permisos y Más para opciones restantes. Estado activo mediante texto y subrayado/marcador, no solo acento. En tableta horizontal, ocultar apariencia del scrollbar de sidebar sin quitar rueda, teclado ni desplazamiento táctil.
- Formularios: controles Spartan, etiqueta asociada y error contextual; mover foco al primer control útil al abrir, regresar al origen al cerrar con Escape. Acciones finales alcanzables, conservar borrador cuando se cambia selección no destructiva. No sustituir un ingreso/gasto real por un flujo equivalente visualmente.
- Operaciones: movimientos agrupados por fecha; inspector comparte detalle real, moneda original y conversión, responsable, estado y vínculo. Tablas con cabecera y pie estables, solo filas desplazables cuando hay espacio limitado; en móvil una lista equivalente con acceso a todos los campos y acciones. No esconder cifras completas.
- Gráficas y KPI: resumen, explicación visual y detalle consultable. Gráficas con moneda, periodo, leyenda, tabla alternativa cuando aplica; sin extrapolar datos inexistentes. Nuevo tablero puede ofrecer cuatro gráficas esenciales como preset explícito y conservar catálogo/restauración de ocultas, vacío y copia; nunca editar tableros existentes sin acción.
- Avisos: toast inferior no tapa acciones persistentes o navegación; reportar problema desde menú de perfil/Más, no botón flotante encima del contenido. PWA no afirma guardado confirmado antes de respuesta servidor.

## 5. Distribución y responsive

`Pantalla` define cortes 600/1024/1280/2560; ancho >=1280 con puntero grueso puede seguir siendo tableta; ultrawide requiere proporción >=2:1 y puntero no táctil. Usar contenedor de contenido real (container finance) para densidad: 650 px permite dos KPI, 1100 px activa spans de gráficas. No forzar una rejilla desktop comprimida.

| Tamaño                          | Composición                                                                                                                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 320–430 móvil                   | Una columna, barra de acciones compacta, filtros accesibles, detalle en hoja/panel adaptable, scroll natural vertical. Mantener misma información y operaciones que tableta; listas, tablas plegables/carousel solo si la lectura completa sigue disponible. |
| 768×1024 tableta vertical       | Resumen sobre detalle; tablas y gráficas a ancho útil, navegación compacta, acciones táctiles.                                                                                                                                                               |
| 1024×768 y 1180×820 horizontal  | Agrupar gráfico+detalle cuando mejora lectura, no forzar scroll de toda página ni paneles internos redundantes; inspector lateral.                                                                                                                           |
| 1440×900 escritorio             | Sidebar y columnas por tarea, cabecera visible, paneles con contenido estable.                                                                                                                                                                               |
| 2560×1080 / 3440×1440 ultrawide | Aprovechar espacio útil con gráfica y detalle; no estirar una sola fila/tarjeta a todo el ancho.                                                                                                                                                             |

Unidad de espaciado 4 px; preferir gaps de 8,12,16,24 según agrupación, no cambiar toda la app a un tamaño fijo. Controlar `min-w-0`, contenedores flex y columnas minmax(0,1fr). Alineación coherente para etiquetas e importes. Densidad compacta existente define filas lista 56px, tabla 44px y cabecera tabla 36px. El movimiento es informativo; respetar prefers-reduced-motion, sin transiciones que oculten foco o causen retraso.

## 6. Notas de diseño e iteración

Para rediseño local, describir una estación financiera profesional, de composición limpia, agrupada por tarea, con paleta intercambiable, importes completos y navegación táctil. Usar el tema seleccionado como referencia, no el hex primario del YAML sin contexto.

Ejemplos de instrucciones visuales (no ejecutadas en servicio externo):

- Inicio: saldo/periodo y KPI primero, después análisis y agenda, acceso a registros completos; en móvil reorganizar en secuencia útil, sin perder acciones.
- Movimientos: filtros siempre alcanzables, día/neto visibles, fila legible con monto y divisa, apertura de detalle completa sin perder selección.
- Formularios: pantalla estrecha con etiquetas visibles, confirmación alcanzable y persistencia real; adaptar dos columnas a una sin eliminar campos.

Criterios de aceptación: comparar 320/390/430, 768×1024/1024×768 y 1440/2560+, claro/oscuro y tema propio; teclado, touch y movimiento reducido. Sin desbordamiento lateral, elementos pasivos no simulan acciones, foco restaura, fechas e importes inequívocos, no hay duplicados de acciones o H1. Probar rutas y roles con datos sintéticos; no confundir extraer tokens con verificación de cada vista.

Fuentes locales: src/styles.css, src/spartan.css, src/responsive.css, src/app/core/state/theme.ts, src/app/ui/pantalla/pantalla.ts, shell, mobile-navigation, vistas dashboard y workspace. Metodología pública: [Google Labs Stitch: extract-design-md](https://github.com/google-labs-code/stitch-skills/blob/main/plugins/stitch-design/skills/extract-design-md/SKILL.md) (modo fuente Angular), complementada por criterios UI/UX de legibilidad, jerarquía, contraste, foco y paridad entre dispositivos.
