# Auditoría de avisos emergentes en Gestor Finanzas

## Regla de interfaz

- Los avisos breves al pasar el puntero o enfocar un control usan `HlmTooltip` de Spartan (`[hlmTooltip]`).
- En controles interactivos se conserva el nombre accesible (`aria-label` o texto visible). El tooltip complementa el nombre; no lo sustituye.
- Los nombres largos se recortan dentro de su fila o celda; el aviso muestra el texto completo sin empujar columnas ni iconos.
- Los títulos de pestañas, diálogos y tarjetas son encabezados, no tooltips. Los controles que necesitan interacción táctil o alojan botones siguen usando un popover o diálogo.
- `pnpm test:scripts` analiza las plantillas Angular y falla si aparece un `title` nativo para mostrar avisos de interfaz. No cambia títulos propios de componentes.

## Cobertura

Se revisaron navegación, Inicio, Movimientos, Cuentas, Calendario, Personas, Patrimonio, Planificación, Reportes, Notificaciones, Administración, Preferencias, Carga histórica y componentes compartidos (formularios, indicadores y tablas).

## Avisos dentro de gráficos

Un indicador sobre un control HTML no es lo mismo que la lectura de datos bajo el puntero. En las gráficas, el motor ECharts determina qué punto o eje se está consultando y construye la lectura, a veces con varias series, moneda, movimientos y contexto. Spartan necesita un elemento real para anclar su tooltip. Reemplazar el formateador por HTML no crea un componente Angular ni preserva esas interacciones.

Los tooltips de datos de ECharts conservan su motor y adoptan por defecto el contraste y la densidad de Spartan. Migrarlos de verdad requiere un adaptador que conserve cruces de ejes, series agrupadas, zoom, interacción táctil y alternativas accesibles, con regresión por tipo de gráfica. No se presentan como tooltips Spartan. Las conexiones del mapa Foblex conservan su título de arista: no se reemplaza el área activa de la curva por un nuevo punto interactivo.

## Verificación

La migración es local y no cambia cálculos ni permisos. El recorrido de Movimientos verifica un nombre de cuenta largo, el tooltip con el texto completo y un check estable. El caso de Administración cubre identificadores largos que no deben desbordar la pantalla.
