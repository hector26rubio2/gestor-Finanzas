# Seguimiento visual por dispositivo

Prioridad acordada: móvil → tablet → escritorio → ultrawide. Se cierra cada fase por módulo y por componente antes de avanzar. Las funcionalidades nuevas y ampliaciones quedan separadas del trabajo visual.

## Estado real

Las 11 vistas principales tienen composiciones por dispositivo implementadas y publicadas: Inicio, Movimientos, Cuentas, Calendario, Personas, Patrimonio, Planificación, Reportes, Notificaciones, Administración y Preferencias. Los componentes internos compartidos no se consideran revisados ni migrados por ese hecho.

Inventario: 321 componentes y 197 directivas (518 declaraciones). Las primitivas de Spartan también están incluidas para revisar su uso, sin proponer duplicarlas. Los formularios, detalles, filtros, gráficas, estados, navegación y módulos administrativos tienen entradas propias.

## Las cuatro fases

- [ ] [Móvil](01-movil.md): 485 declaraciones aplicables; 11 composiciones específicas presentes. Revisión integral pendiente.
- [ ] [Tablet](02-tablet.md): 485 declaraciones aplicables; 11 composiciones específicas presentes. Revisión integral pendiente.
- [ ] [Escritorio](03-desktop.md): 485 declaraciones aplicables; 11 composiciones específicas presentes. Revisión integral pendiente.
- [ ] [Ultrawide](04-ultrawide.md): 485 declaraciones aplicables; 11 composiciones específicas presentes. Revisión integral pendiente.

## Qué está hecho y qué falta

| Área                                   | Implementado                                      | Revisado visualmente                           | Falta migrar                                                      |
| -------------------------------------- | ------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------- |
| 11 vistas principales                  | Cuatro composiciones por vista                    | Recorrido exhaustivo pendiente                 | No falta crear los contenedores; evaluar sus interiores           |
| Tablas, filtros, formularios, detalles | Componentes compartidos y adaptaciones existentes | Pendiente por entrada y dispositivo            | Por determinar con evidencia; no declarar completos por pasar CI  |
| Preferencias                           | Corrección de vista previa y anchos publicada     | Comprobación puntual de fondo y desbordamiento | Resto de estados y subflujos pendiente                            |
| Primitivas UI y Spartan                | Existentes                                        | Pendiente dentro de cada vista                 | Reutilizar y ajustar; separar solo cuando la interacción lo exija |

## Cola funcional separada

- Fondo de temas: corregida la vista previa; falta reproducir cualquier diferencia adicional en filtros, portales y cambio de perfil.
- Cambios locales antiguos: cuentas al vuelo ya presente; recuperada protección de arrastre; resto de carga/armazón requiere comparación semántica. No fusionar copias antiguas completas.
- Rendimiento: liberados observadores y listeners y canceladas consultas de historial al salir/cambiar rango; perfil completo de memoria pendiente.
- Importación/exportación: aplazada.

## Regla de cierre

Solo marcar una entrada al registrar ruta, tamaños, temas, estados revisados y evidencia visual. Un componente compartido puede cerrarse sin migración si cumple el diseño del dispositivo. Una nueva composición requiere conservar permisos, datos, traducciones y acciones existentes. Se revisa primero navegación móvil, luego Inicio, Movimientos y sus formularios, Cuentas y tarjetas, resto de módulos y Administración por submódulo.
