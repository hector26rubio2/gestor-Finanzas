# PDF de Crear informe

La salida compuesta usa el jsPDF ya instalado. El PDF rápido del Explorador conserva su formato. El informe compuesto usa A4 vertical, portada compacta, página de resumen, gráficas PNG transparentes de alta resolución, y anexo tabular con cabecera repetida. Los encabezados, cifras, notas y tabla son texto PDF, no capturas.

- Los indicadores se calculan sobre movimientos confirmados con efecto económico, bajo el mismo filtro de cuenta del informe. El anexo incluye todas las filas confirmadas del periodo principal, no solo la previsualización paginada.
- Si la persona puede consultar comparativos, se requiere cobertura completa para el periodo principal y el tramo inmediatamente anterior de igual número de días. Si hay un fallo o datos parciales, no se exporta; no se sustituyen por ceros. Sin ese permiso no se agregan indicadores ni la tabla de comparación. Las gráficas conservan los permisos por familia.
- El valor destacado de una gráfica usa sus filas de datos de origen, no interpreta píxeles ni atribuye causas. La exportación no registra cambios en la aplicación.

Referencias de diseño (sin copiar código, estilos ni recursos de las plantillas):

- [Business Report](https://github.com/garethwebber/business-report), Apache-2.0: jerarquía entre apertura, análisis y detalle; tablas con bandas alternas.
- [tl-modern-report](https://typst.app/universe/package/tl-modern-report), MIT: portada sobria y encabezado/pie repetibles.
