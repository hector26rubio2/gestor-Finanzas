# Corte local Ultrawide de Gestor Finanzas

## Qué queda como base

Este corte integra en `main` local las rondas de trabajo y verificación de Ultrawide. La evidencia se obtuvo en Chrome con datos ficticios y bases aisladas. Los recorridos se hicieron por módulo; este documento no equivale a una certificación de todas las combinaciones de permisos, resoluciones o datos del producto.

| Área                                          | Qué quedó verificado en las rondas locales                                                                                                                                                                                                                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inicio                                        | Resumen, Explorador y Estadística; carrusel de KPI, ancho independiente, personalización de gráficas, distribución histórica y proyección basada en movimientos. Proyectado contra real parte de una versión guardada y un mes cerrado.                                                                     |
| Movimientos, Calendario y Cuentas             | Recorridos por módulo en local. Incluyen movimientos históricos, ocurrencias recurrentes y trazabilidad de extractos/abonos donde existe evidencia. No atribuir movimientos a un extracto si el vínculo no existe.                                                                                          |
| Personas y Deudas, Patrimonio y Planificación | Recorridos por módulo; flujo y proyección separan caja, deuda, intereses, ahorro e inversiones. Las acciones de un plan no alteran balances hasta confirmar un movimiento.                                                                                                                                  |
| Reportes                                      | Explorador, galerías y permisos por familia; Crear informe con plantilla, gráficas A4, movimientos opcionales, CSV y PDF. Se usan datos observados; la proyección se explora en Inicio. Excel nativo está fuera del alcance.                                                                                |
| Carga histórica                               | Preparación, previsualización y carga aislada; conciliación, filtros, exportación y prevención de duplicados. No se usaron datos de una organización habitual.                                                                                                                                              |
| Preferencias y Notificaciones                 | Apariencia y Categorías adaptadas a Ultrawide; listas con desplazamiento propio, límites y avisos, persistencia de lectura, privacidad y portabilidad. No se habilitaron notificaciones con la PWA cerrada.                                                                                                 |
| Tutoriales                                    | Las 36 guías se recorrieron con datos ficticios. En listas largas se desplazan los pasos, no todo Preferencias.                                                                                                                                                                                             |
| Administración                                | Cabecera compacta; Usuarios, Organizaciones, Roles, Funcionalidades, Auditoría y Errores con permisos. El editor de Roles es en línea, y sus permisos abren paneles con desplazamiento propio. Las trazas muestran solo fases y eventos efectivamente registrados. El borrado exige permiso y confirmación. |

## Traslado de usuarios no es migración de datos

En Usuarios, el rol actual corresponde a la organización de origen. Para trasladar a alguien se elige un rol de destino y se confirma una sola operación. Las cuentas, movimientos y demás datos financieros **permanecen en origen**. Cancelar no realiza escrituras.

La consolidación es distinta: reúne datos de propietarios en General y archiva otras organizaciones. La acción «Dejar solo la general» también solicita borrar las demás. No se debe usar para mover a una sola persona.

## Qué no se hizo al integrar

- No se hizo push, despliegue ni prueba con datos financieros reales.
- El corte no reemplaza la API local habitual ni la de Render.
- No se reutilizan como certificación de producción las pruebas realizadas en bases aisladas. La API activa, el CI publicado y QA de Finanzas Ronda 2 se comprobarán por separado.
- Los reportes descargados, capturas de pruebas y configuración personal del IDE no son parte del código del corte.

## Próxima pasada: Escritorio → Tablet → Móvil

1. Comenzar por **Inicio en Escritorio**. Usar Ultrawide como referencia funcional, no como diseño que se deba comprimir sin cambios. Mantener cálculos, datos, permisos y comportamiento.
2. Revisar a 1280×720 y 1920×1080: jerarquía de KPI, uso del ancho, controles visibles, paneles superpuestos, desplazamientos internos y navegación por teclado.
3. Recorrer Movimientos, Calendario, Cuentas, Personas y Deudas, Patrimonio, Planificación, Reportes, Carga histórica, Administración, Preferencias y Notificaciones. Probar también los tutoriales que apuntan a controles que cambien de posición.
4. Repetir la revisión para Tablet y luego para Móvil, comprobando interacción táctil, áreas de toque y listas. Probar cada vista primero en local con datos ficticios.
5. Solo cuando se aprueben las tres pasadas, preparar una publicación separada y validar el despliegue con QA.
