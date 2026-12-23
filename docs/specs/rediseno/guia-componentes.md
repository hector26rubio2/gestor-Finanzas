# Guía de componentes y composición

Aplicar a las variantes de Gestor Finanzas, sin cambiar reglas contables ni permisos. Usar primero los controles de Spartan y los componentes existentes. Compartir un patrón cuando se repita, no imponer una sola composición para todas las vistas.

| Tipo de vista                                            | Composición                                                                                                                                                          |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Operación (Movimientos, Administración, Carga histórica) | Título y acción principal, filtros junto al listado, después filas y paginación. El detalle aparece al seleccionarlo; no reservar una columna vacía.                 |
| Análisis (Inicio, Patrimonio, Reportes, Planificación)   | Cifra útil, comparación y detalle verificable. Evitar volver a presentar el mismo dato como otra tarjeta o gráfica. Llevar el período y filtros al pasar al detalle. |
| Edición (Extractos, Preferencias, Nuevo movimiento)      | Ordenar por tarea. Mostrar las acciones de edición cerca del formulario; no competir con acciones generales. Mantener visibles Cancelar o Cerrar.                    |

## Tema, espacio y tamaño

- Mantener fondo, contenido y panel flotante como niveles distintos. Separar secciones con jerarquía y espacio antes de añadir cajas anidadas. Alinear título, filtros y contenido en los bordes comunes de la vista.
- Usar colores semánticos del tema activo. No fijar violeta ni ajustar globalmente una paleta para resolver un contraste de un componente. El estado activo o el error debe distinguirse también por texto, borde, forma o indicador.
- Dar ancho por contenido real. No partir una moneda de su cifra, ni ocultar fechas o importes para ganar espacio. En celular, dar otra línea al importe si hace falta. Agrupar los tres campos de Tableta horizontal en una fila cuando quepan, con columnas proporcionales. En ultrawide, usar el ancho extra solo para contexto útil.
- Mantener objetivos táctiles de 44 por 44 px en los controles principales; en escritorio se puede compactar la densidad sin reducir legibilidad. Probar con textos largos, monedas y los idiomas del producto.

## Comportamiento y accesibilidad

- Evitar scroll lateral de página. Dar scroll al área que lo necesita; en listados de Tableta mantener encabezado y paginación visibles. Las pestañas pueden deslizarse dentro de su propia banda; la activa debe quedar a la vista.
- En formularios, colocar primero la decisión principal y después los datos obligatorios. Mostrar solo campos aplicables y diferenciar resultado calculado de valor editable. Al guardar con errores, señalar los campos, enfocar el primero y mantener el borrador.
- Distinguir espera, guardado confirmado, error y guardado sin confirmación. Mostrar el estado cerca de la acción, no reenviar escrituras automáticamente ni informar un éxito que el servidor no confirmó. Distinguir error, estado vacío y falta de permiso.
- En gráficas, usar nombres, unidades, rango y señales que no dependan solo del color. Permitir consultar datos con teclado o tabla; reutilizar la misma serie y sus filtros, con cifras completas. Volver de un detalle sin perder selección o posición cuando el flujo lo permite.
- Probar cada cambio en su ruta real, con móvil angosto, ambas orientaciones de Tableta, escritorio y ultrawide donde aplique. Incluir teclado, toque, claro, oscuro y una paleta propia. Comparar composición y contenido con datos de prueba, no solo el ancho del documento.

Referencias de la auditoría: [viewport-audit](https://github.com/jakubkrehel/skills/tree/main/skills/viewport-audit), [better-interface](https://github.com/jakubkrehel/skills/tree/main/skills/better-interface) y [redesign-skill](https://github.com/tasteskill/tasteskill/blob/main/skills/redesign-skill/SKILL.md). Esta guía recoge criterios de diseño; no certifica que todas las vistas ya los cumplan.
