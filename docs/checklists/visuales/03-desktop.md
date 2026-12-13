# Checklist visual de escritorio

Fecha: 2026-12-09. Base de código: 97612bd. Estado: en espera de cerrar la fase anterior.

## Cómo leer el estado

Una casilla marcada significa revisión visual completa del componente en esta fase, no solo existencia del archivo. Todas las casillas parten pendientes: los controles automáticos y la integración publicada no sustituyen esta revisión.

- **Propio implementado:** existe una composición específica para este dispositivo; falta revisar su resultado y sus estados.
- **Compartido por evaluar:** existe el componente, pero falta decidir si su adaptación actual basta o necesita migración/rediseño. No se requiere duplicarlo si puede reutilizarse correctamente.
- **Primitiva reutilizada:** componente o directiva base; se revisa dentro de las vistas que lo usan. No se migra creando cuatro copias.
- **Migrar confirmado:** usar este estado únicamente tras encontrar una adaptación insuficiente, con ruta, captura y criterio de aceptación.

Inventario de esta fase: 485 declaraciones (288 componentes y 197 directivas). Se excluyen las composiciones específicas de los otros tres dispositivos. El inventario registra declaraciones existentes, no asegura que todas estén montadas o alcanzables.

## Criterio de revisión

Tamaños: 1280, 1440 y 1919 px; zoom al 200 %. Tablas densas legibles, filtros en barra, teclado y foco visibles, formularios con ancho útil, detalles sin cubrir acciones.

Para cerrar cada componente: comprobar estado normal, vacío, carga, error y texto largo; tema claro, oscuro y propio; etiquetas traducidas; foco, apertura/cierre, desplazamiento y acciones visibles. Si no aplica algún estado, registrarlo como no aplicable. No marcar una pantalla por revisar solo su contenedor.

## Evidencia ya disponible

Integración de las 11 vistas principales y controles obligatorios aprobados en main. Comprobación puntual de Preferencias sin desbordamiento a 390, 768, 1280, 1440 y 2560 px; vista previa y página con el mismo fondo oscuro a 1440 px. Esto no cierra los componentes ni los subflujos de esta lista.

## Vista por vista y componente por componente

### Armazón y navegación global

- [ ] [AppComponent](../../../src/app/app.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ShellComponent](../../../src/app/shell/shell.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Inicio

- [ ] [InicioAvisosComponent](../../../src/app/pages/dashboard/componentes/inicio-avisos/inicio-avisos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioCategoriaLocalComponent](../../../src/app/pages/dashboard/componentes/inicio-categoria-local/inicio-categoria-local.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioFiltrosComponent](../../../src/app/pages/dashboard/componentes/inicio-filtros/inicio-filtros.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioKpisComponent](../../../src/app/pages/dashboard/componentes/inicio-kpis/inicio-kpis.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioOverlaysComponent](../../../src/app/pages/dashboard/componentes/inicio-overlays/inicio-overlays.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioPersonalizarComponent](../../../src/app/pages/dashboard/componentes/inicio-personalizar/inicio-personalizar.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioPresupuestosComponent](../../../src/app/pages/dashboard/componentes/inicio-presupuestos/inicio-presupuestos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioRecientesListaComponent](../../../src/app/pages/dashboard/componentes/inicio-recientes-lista/inicio-recientes-lista.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioRecientesTablaComponent](../../../src/app/pages/dashboard/componentes/inicio-recientes-tabla/inicio-recientes-tabla.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioTablaExplorarComponent](../../../src/app/pages/dashboard/componentes/inicio-tabla-explorar/inicio-tabla-explorar.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioTableroGridComponent](../../../src/app/pages/dashboard/componentes/inicio-tablero-grid/inicio-tablero-grid.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioWidgetControlesComponent](../../../src/app/pages/dashboard/componentes/inicio-widget-controles/inicio-widget-controles.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioWidgetCuerpoComponent](../../../src/app/pages/dashboard/componentes/inicio-widget-cuerpo/inicio-widget-cuerpo.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ComparativosComponent](../../../src/app/pages/dashboard/comparativos/comparativos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [DashboardComponent](../../../src/app/pages/dashboard/dashboard.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [InicioEscritorioComponent](../../../src/app/pages/dashboard/vistas/escritorio/inicio-escritorio/inicio-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [KpiRangesEditorComponent](../../../src/app/pages/dashboard/kpis/kpi-ranges-editor/kpi-ranges-editor.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [KpiStripComponent](../../../src/app/pages/dashboard/kpis/kpi-strip/kpi-strip.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [FlowItemComponent](../../../src/app/pages/dashboard/layout/flow-item/flow-item.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ResumenAgendaComponent](../../../src/app/pages/dashboard/componentes/resumen-agenda/resumen-agenda.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ResumenCuentasComponent](../../../src/app/pages/dashboard/componentes/resumen-cuentas/resumen-cuentas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ResumenDeudoresComponent](../../../src/app/pages/dashboard/componentes/resumen-deudores/resumen-deudores.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ResumenTarjetasComponent](../../../src/app/pages/dashboard/componentes/resumen-tarjetas/resumen-tarjetas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SelectorDeTablerosComponent](../../../src/app/pages/dashboard/tableros/selector-de-tableros.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AccountListComponent](../../../src/app/pages/dashboard/widgets/account-list/account-list.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CategoryListComponent](../../../src/app/pages/dashboard/widgets/category-list/category-list.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ColorScaleComponent](../../../src/app/pages/dashboard/widgets/color-scale/color-scale.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CreadorDeWidgetComponent](../../../src/app/pages/dashboard/widgets/creador-de-widget/creador-de-widget.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [StatusBarsComponent](../../../src/app/pages/dashboard/widgets/status-bars/status-bars.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [WidgetCardComponent](../../../src/app/pages/dashboard/widgets/widget-card/widget-card.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [WidgetControlsComponent](../../../src/app/pages/dashboard/widgets/widget-controls/widget-controls.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Movimientos

- [ ] [MovimientosEscritorioComponent](../../../src/app/features/movements/vistas/escritorio/movimientos-escritorio/movimientos-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [MovimientosHojaFiltrosComponent](../../../src/app/features/movements/vistas/movil/movimientos-hoja-filtros/movimientos-hoja-filtros.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovimientosListaPorDiaComponent](../../../src/app/features/movements/dispositivos/movimientos-lista-por-dia.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovimientosResumenDelPeriodoComponent](../../../src/app/features/movements/vistas/ultra/movimientos-resumen-del-periodo/movimientos-resumen-del-periodo.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovimientosTablaComponent](../../../src/app/features/movements/componentes/tabla-de-movimientos/tabla-de-movimientos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ImportarMovimientosComponent](../../../src/app/features/movements/importar/importar-movimientos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementsTabComponent](../../../src/app/features/movements/movements-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Formulario de movimiento

- [ ] [MovementAttributionFieldComponent](../../../src/app/features/movement-form/attribution-field/attribution-field.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementCategoryFieldComponent](../../../src/app/features/movement-form/category-field/category-field.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementCoreFieldsComponent](../../../src/app/features/movement-form/core-fields/core-fields.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementCounterpartyFieldComponent](../../../src/app/features/movement-form/counterparty-field/counterparty-field.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementCurrencyFieldsComponent](../../../src/app/features/movement-form/currency-fields/currency-fields.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementFinancingFieldsComponent](../../../src/app/features/movement-form/financing-fields/financing-fields.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementInstallmentFieldsComponent](../../../src/app/features/movement-form/installment-fields/installment-fields.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementFormComponent](../../../src/app/features/movement-form/movement-form.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovementRecurrenceFieldsComponent](../../../src/app/features/movement-form/recurrence-fields/recurrence-fields.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Cuentas y tarjetas

- [ ] [AccountsTabComponent](../../../src/app/features/accounts/accounts-tab.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AccountsEscritorioComponent](../../../src/app/features/accounts/vistas/escritorio/accounts-escritorio/accounts-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [AccionesDeCuentaComponent](../../../src/app/features/accounts/componentes/acciones-de-cuenta/acciones-de-cuenta.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [DetalleDeCuentaComponent](../../../src/app/features/accounts/componentes/detalle-de-cuenta/detalle-de-cuenta.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [FilaDeCuentaComponent](../../../src/app/features/accounts/componentes/fila-de-cuenta/fila-de-cuenta.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [FiltrosDeCuentasComponent](../../../src/app/features/accounts/componentes/filtros-de-cuentas/filtros-de-cuentas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [GraficaDeFlujoComponent](../../../src/app/features/accounts/componentes/grafica-de-flujo/grafica-de-flujo.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [GraficaDeSaldosComponent](../../../src/app/shared/graficas/grafica-de-saldos/grafica-de-saldos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [IndicadoresDeCuentasComponent](../../../src/app/features/accounts/componentes/indicadores-de-cuentas/indicadores-de-cuentas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MovimientosDeCuentaComponent](../../../src/app/features/accounts/componentes/movimientos-de-cuenta/movimientos-de-cuenta.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [TablaDeMovimientosComponent](../../../src/app/features/accounts/componentes/tabla-de-movimientos/tabla-de-movimientos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [TarjetaCreditoVisualComponent](../../../src/app/features/accounts/componentes/tarjeta-credito-visual/tarjeta-credito-visual.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Formulario de cuenta y tarjeta

- [ ] [AccountFormComponent](../../../src/app/features/account-form/account-form.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CrearCuentaAlVueloComponent](../../../src/app/features/account-form/crear-cuenta-al-vuelo.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Calendario

- [ ] [CalendarTabComponent](../../../src/app/features/calendar/calendar-tab.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CalendarEscritorioComponent](../../../src/app/features/calendar/vistas/escritorio/calendar-escritorio/calendar-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [CabeceraDeCalendarioComponent](../../../src/app/features/calendar/componentes/cabecera-de-calendario/cabecera-de-calendario.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CalendarioAnioComponent](../../../src/app/features/calendar/componentes/calendario-anio/calendario-anio.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CalendarioHorasComponent](../../../src/app/features/calendar/componentes/calendario-horas/calendario-horas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CalendarioMesCompactoComponent](../../../src/app/features/calendar/componentes/calendario-mes-compacto/calendario-mes-compacto.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CalendarioMesGrandeComponent](../../../src/app/features/calendar/componentes/calendario-mes-grande/calendario-mes-grande.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [DiaElegidoComponent](../../../src/app/features/calendar/componentes/dia-elegido/dia-elegido.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ObligacionesDeCalendarioComponent](../../../src/app/features/calendar/componentes/obligaciones-de-calendario/obligaciones-de-calendario.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [RecurrentesDeCalendarioComponent](../../../src/app/features/calendar/componentes/recurrentes-de-calendario/recurrentes-de-calendario.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [VistaDeCalendarioComponent](../../../src/app/features/calendar/componentes/vista-de-calendario/vista-de-calendario.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Personas

- [ ] [PeopleEscritorioComponent](../../../src/app/features/people/vistas/escritorio/people-escritorio/people-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [AvisoOtrasMonedasComponent](../../../src/app/features/people/componentes/aviso-otras-monedas/aviso-otras-monedas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PersonaFichaComponent](../../../src/app/features/people/componentes/ficha-de-persona/ficha-de-persona.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PersonasGraficaComponent](../../../src/app/features/people/partes/grafica-de-saldos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PersonaHistorialComponent](../../../src/app/features/people/componentes/historial-de-persona/historial-de-persona.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [IndicadoresDePersonasComponent](../../../src/app/features/people/componentes/indicadores-de-personas/indicadores-de-personas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PersonasListaComponent](../../../src/app/features/people/componentes/lista-de-personas/lista-de-personas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PersonasTablaComponent](../../../src/app/features/people/componentes/tabla-de-personas/tabla-de-personas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PeopleTabComponent](../../../src/app/features/people/people-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Pago de deudas

- [ ] [DebtPaymentComponent](../../../src/app/features/debt-payment/debt-payment.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Patrimonio

- [ ] [PortfolioEscritorioComponent](../../../src/app/features/portfolio/vistas/escritorio/portfolio-escritorio/portfolio-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [CarteraDetalleComponent](../../../src/app/features/portfolio/componentes/detalle-de-inversion/detalle-de-inversion.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CarteraDistribucionComponent](../../../src/app/features/portfolio/componentes/distribucion/distribucion.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CarteraCostoValorComponent](../../../src/app/features/portfolio/componentes/grafica-costo-valor/grafica-costo-valor.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [IndicadoresDeCarteraComponent](../../../src/app/features/portfolio/componentes/indicadores-de-cartera/indicadores-de-cartera.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CarteraListaComponent](../../../src/app/features/portfolio/componentes/lista-de-inversiones/lista-de-inversiones.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CarteraTablaComponent](../../../src/app/features/portfolio/componentes/tabla-de-inversiones/tabla-de-inversiones.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PortfolioTabComponent](../../../src/app/features/portfolio/portfolio-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Operaciones de inversión

- [ ] [InvestmentOperationComponent](../../../src/app/features/investment-operation/investment-operation.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Valoración de inversión

- [ ] [InvestmentValuationComponent](../../../src/app/features/investment-valuation/investment-valuation.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Planificación

- [ ] [PlanningEscritorioComponent](../../../src/app/features/planning/vistas/escritorio/planning-escritorio/planning-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [DeudasDelPlanComponent](../../../src/app/features/planning/componentes/deudas-del-plan/deudas-del-plan.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [EventosDelPlanComponent](../../../src/app/features/planning/componentes/eventos-del-plan/eventos-del-plan.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [FlujoDelPlanComponent](../../../src/app/features/planning/componentes/flujo-del-plan/flujo-del-plan.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [GraficasDelSimuladorComponent](../../../src/app/features/planning/componentes/graficas-del-simulador/graficas-del-simulador.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MetasDelPlanComponent](../../../src/app/features/planning/componentes/metas-del-plan/metas-del-plan.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [MetricasDelSimuladorComponent](../../../src/app/features/planning/componentes/metricas-del-simulador/metricas-del-simulador.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ParametrosDelSimuladorComponent](../../../src/app/features/planning/componentes/parametros-del-simulador/parametros-del-simulador.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PresupuestosDelPlanComponent](../../../src/app/features/planning/componentes/presupuestos-del-plan/presupuestos-del-plan.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SelectorDeObjetivoComponent](../../../src/app/features/planning/componentes/selector-de-objetivo/selector-de-objetivo.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PlanningTabComponent](../../../src/app/features/planning/planning-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Presupuestos

- [ ] [BudgetsPanelComponent](../../../src/app/features/budgets/budgets-panel.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Reportes

- [ ] [ReportsEscritorioComponent](../../../src/app/features/reports/vistas/escritorio/reports-escritorio/reports-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [ExploradorDeReportesComponent](../../../src/app/features/reports/componentes/explorador-de-reportes/explorador-de-reportes.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [DetalleDeReportesComponent](../../../src/app/features/reports/componentes/detalle-de-reportes/detalle-de-reportes.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [IndicadoresDeReportesComponent](../../../src/app/features/reports/componentes/indicadores-de-reportes/indicadores-de-reportes.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PestanasDeReportesComponent](../../../src/app/features/reports/componentes/pestanas-de-reportes/pestanas-de-reportes.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [RangoDeReportesComponent](../../../src/app/features/reports/componentes/rango-de-reportes/rango-de-reportes.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ReporteComponent](../../../src/app/features/reports/componentes/reporte/reporte.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SeccionExploradorComponent](../../../src/app/features/reports/componentes/seccion-explorador/seccion-explorador.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ReportsTabComponent](../../../src/app/features/reports/reports-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Notificaciones

- [ ] [NotificacionesEscritorioComponent](../../../src/app/features/notifications/vistas/escritorio/notificaciones-escritorio/notificaciones-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [NotificationsTabComponent](../../../src/app/features/notifications/notifications-tab.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [NotificacionesDetalleComponent](../../../src/app/features/notifications/componentes/notificaciones-detalle/notificaciones-detalle.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [NotificacionesListaComponent](../../../src/app/features/notifications/componentes/notificaciones-lista/notificaciones-lista.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Administración

- [ ] [AdminComponent](../../../src/app/pages/admin/admin.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AdminEscritorioComponent](../../../src/app/pages/admin/vistas/escritorio/admin-escritorio/admin-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [AdminOverviewComponent](../../../src/app/pages/admin/componentes/overview/admin-overview.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AdminBotonFiltrosComponent](../../../src/app/pages/admin/componentes/panel/admin-boton-filtros.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AdminFilaInterruptorComponent](../../../src/app/pages/admin/componentes/panel/admin-fila-interruptor.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AdminGridComponent](../../../src/app/pages/admin/componentes/panel/admin-grid.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AdminListaMovilComponent](../../../src/app/pages/admin/componentes/panel/admin-lista-movil.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AdminPanelComponent](../../../src/app/pages/admin/componentes/panel/admin-panel.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [BarraDeUsuariosComponent](../../../src/app/pages/admin/componentes/barra-de-usuarios/barra-de-usuarios.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ChipsDeMiembrosComponent](../../../src/app/pages/admin/componentes/chips-de-miembros/chips-de-miembros.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [FichaUsuarioComponent](../../../src/app/pages/admin/componentes/ficha-usuario/ficha-usuario.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [FilaDeListaComponent](../../../src/app/pages/admin/componentes/fila-de-lista/fila-de-lista.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [FilaDeMiembroComponent](../../../src/app/pages/admin/componentes/fila-de-miembro/fila-de-miembro.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ListaDeMiembrosComponent](../../../src/app/pages/admin/componentes/lista-de-miembros/lista-de-miembros.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PanelDeFichaComponent](../../../src/app/pages/admin/componentes/panel-de-ficha/panel-de-ficha.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SeccionDeAdminComponent](../../../src/app/pages/admin/componentes/seccion-de-admin/seccion-de-admin.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SelectorDeOrganizacionComponent](../../../src/app/pages/admin/componentes/selector-de-organizacion/selector-de-organizacion.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [TablaDeUsuariosComponent](../../../src/app/pages/admin/componentes/tabla-de-usuarios/tabla-de-usuarios.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PermissionPickerComponent](../../../src/app/pages/admin/componentes/permission-picker/permission-picker.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PermissionSectionsComponent](../../../src/app/pages/admin/componentes/permission-picker/permission-sections.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AdminSaveBarComponent](../../../src/app/pages/admin/componentes/save-bar/admin-save-bar.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Preferencias

- [ ] [PreferencesEscritorioComponent](../../../src/app/features/preferences/vistas/escritorio/preferences-escritorio/preferences-escritorio.ts) — Propio implementado. Revisión pendiente.
- [ ] [AjusteDeIdiomaYFuenteComponent](../../../src/app/features/preferences/componentes/ajuste-de-idioma-y-fuente/ajuste-de-idioma-y-fuente.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [AjusteDeTemasComponent](../../../src/app/features/preferences/componentes/ajuste-de-temas/ajuste-de-temas.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [DetalleDeSeccionComponent](../../../src/app/features/preferences/componentes/detalle-de-seccion/detalle-de-seccion.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ListaDeSeccionesComponent](../../../src/app/features/preferences/componentes/lista-de-secciones/lista-de-secciones.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PerfilDeUsuarioComponent](../../../src/app/features/preferences/componentes/perfil-de-usuario/perfil-de-usuario.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SeccionDeCategoriasComponent](../../../src/app/features/preferences/componentes/seccion-de-categorias/seccion-de-categorias.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SeccionDeDatosComponent](../../../src/app/features/preferences/componentes/seccion-de-datos/seccion-de-datos.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SeccionDeMiembrosComponent](../../../src/app/features/preferences/componentes/seccion-de-miembros/seccion-de-miembros.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SeccionDeTutorialComponent](../../../src/app/features/preferences/componentes/seccion-de-tutorial/seccion-de-tutorial.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SelectorDeTemaComponent](../../../src/app/features/preferences/componentes/selector-de-tema/selector-de-tema.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PreferencesTabComponent](../../../src/app/features/preferences/preferences-tab.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [PrivacySectionComponent](../../../src/app/features/preferences/componentes/privacy-section/privacy-section.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ThemePreviewComponent](../../../src/app/features/preferences/componentes/theme-preview/theme-preview.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [ThemeStudioComponent](../../../src/app/features/preferences/componentes/theme-studio/theme-studio.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Acceso

- [ ] [LoginComponent](../../../src/app/pages/login/login.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Administración / audit

- [ ] [AuditTabComponent](../../../src/app/pages/admin/componentes/audit/audit-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Administración / errors

- [ ] [ErrorsTabComponent](../../../src/app/pages/admin/componentes/errors/errors-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Administración / flags

- [ ] [FlagsTabComponent](../../../src/app/pages/admin/componentes/flags/flags-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Administración / organizations

- [ ] [OrganizationSheetComponent](../../../src/app/pages/admin/componentes/organizations/organization-sheet.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [OrganizationsTabComponent](../../../src/app/pages/admin/componentes/organizations/organizations-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Administración / roles

- [ ] [PermissionCatalogComponent](../../../src/app/pages/admin/componentes/roles/permission-catalog.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [RoleSheetComponent](../../../src/app/pages/admin/componentes/roles/role-sheet.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [RolesTabComponent](../../../src/app/pages/admin/componentes/roles/roles-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Administración / summary

- [ ] [SummaryTabComponent](../../../src/app/pages/admin/componentes/summary/summary-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Administración / users

- [ ] [UserSheetComponent](../../../src/app/pages/admin/componentes/users/user-sheet.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [UsersTabComponent](../../../src/app/pages/admin/componentes/users/users-tab.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Área de trabajo

- [ ] [InspectorComponent](../../../src/app/pages/workspace/inspector/inspector.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [WorkspaceComponent](../../../src/app/pages/workspace/workspace.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Bienvenida

- [ ] [BienvenidaBetaComponent](../../../src/app/features/bienvenida-beta/bienvenida-beta.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Cambio de organización

- [ ] [SelectorDeOrganizacionComponent](../../../src/app/features/cambiar-organizacion/selector-de-organizacion.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Compartidos / command-palette

- [ ] [CommandPaletteComponent](../../../src/app/shared/command-palette/command-palette.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Compartidos / graficas

- [ ] [ConfiguradorVisualComponent](../../../src/app/shared/graficas/configurador/configurador.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [EditorDeVistaComponent](../../../src/app/shared/graficas/editor-de-vista/editor-de-vista.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [GaleriaVisualComponent](../../../src/app/shared/graficas/galeria-visual/galeria-visual.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Compartidos / mobile-navigation

- [ ] [MobileNavigationComponent](../../../src/app/shared/mobile-navigation/mobile-navigation.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Compartidos / movements

- [ ] [CeldaDescripcionComponent](../../../src/app/shared/movements/celdas-de-movimiento.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [CeldaImporteComponent](../../../src/app/shared/movements/celdas-de-movimiento.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [FilaClasificadaComponent](../../../src/app/shared/movements/fila-clasificada.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Compartidos / pwa

- [ ] [AvisoPwaComponent](../../../src/app/shared/pwa/aviso-pwa.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Compartidos / tasas

- [ ] [EstadoDeTasaComponent](../../../src/app/shared/tasas/estado-de-tasa.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Compartidos / tutorial

- [ ] [CentroDeTutorialesComponent](../../../src/app/shared/tutorial/centro-de-tutoriales.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [OfertaDelTutorialComponent](../../../src/app/shared/tutorial/oferta-del-tutorial.ts) — Compartido por evaluar. Revisión pendiente.
- [ ] [SelectorDeIdiomaComponent](../../../src/app/shared/tutorial/selector-de-idioma.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Compartidos / vistas-guardadas

- [ ] [VistasGuardadasComponent](../../../src/app/shared/vistas-guardadas/vistas-guardadas.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / avatar

- [ ] [AvatarInicialesComponent](../../../src/app/ui/avatar/avatar-iniciales.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / bank-card

- [ ] [BankCardComponent](../../../src/app/ui/bank-card/bank-card.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / barra-de-avance

- [ ] [BarraDeAvanceComponent](../../../src/app/ui/barra-de-avance/barra-de-avance.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / carrusel

- [ ] [CarruselComponent](../../../src/app/ui/carrusel/carrusel.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / carrusel-paginas

- [ ] [CarruselPaginasComponent](../../../src/app/ui/carrusel-paginas/carrusel-paginas.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [PaginaDirective](../../../src/app/ui/carrusel-paginas/carrusel-paginas.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / category-badge

- [ ] [CategoryBadgeComponent](../../../src/app/ui/category-badge/category-badge.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / category-icon

- [ ] [CategoryIconComponent](../../../src/app/ui/category-icon/category-icon.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / chart

- [ ] [ChartCardComponent](../../../src/app/ui/chart/chart-card.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [ChartTablaComponent](../../../src/app/ui/chart/chart-tabla.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [ChartComponent](../../../src/app/ui/chart/chart.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [GraficaFantasmaComponent](../../../src/app/ui/chart/grafica-fantasma.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / chips

- [ ] [ChipEstadoComponent](../../../src/app/ui/chips/chip-estado.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [ChipFiltroComponent](../../../src/app/ui/chips/chip-filtro.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / confirm-dialog

- [ ] [ConfirmDialogComponent](../../../src/app/ui/confirm-dialog/confirm-dialog.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / data-table

- [ ] [DataTableComponent](../../../src/app/ui/data-table/data-table.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [FinTableCellDirective](../../../src/app/ui/data-table/table-cell.directive.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [FinTableRowDetailDirective](../../../src/app/ui/data-table/table-row-detail.directive.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / date-field

- [ ] [DateFieldComponent](../../../src/app/ui/date-field/date-field.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / empty-state

- [ ] [EmptyStateComponent](../../../src/app/ui/empty-state/empty-state.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / field

- [ ] [FieldComponent](../../../src/app/ui/field/field.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / fila-movimiento

- [ ] [FilaMovimientoComponent](../../../src/app/ui/fila-movimiento/fila-movimiento.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / hoja

- [ ] [HojaComponent](../../../src/app/ui/hoja/hoja.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / icon

- [ ] [IconComponent](../../../src/app/ui/icon/icon.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [LogoDeArranqueComponent](../../../src/app/ui/icon/logo-de-arranque.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / icon-picker

- [ ] [IconPickerComponent](../../../src/app/ui/icon-picker/icon-picker.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / indicador

- [ ] [IndicadorComponent](../../../src/app/ui/indicador/indicador.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / kpi

- [ ] [KpiComponent](../../../src/app/ui/kpi/kpi.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / kpi-grid

- [ ] [KpiGridComponent](../../../src/app/ui/kpi-grid/kpi-grid.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / lista-y-detalle

- [ ] [DetalleComponent](../../../src/app/ui/lista-y-detalle/detalle.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [ListaYDetalleComponent](../../../src/app/ui/lista-y-detalle/lista-y-detalle.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / logo

- [ ] [LogoComponent](../../../src/app/ui/logo/logo.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / monto-input

- [ ] [MontoInputDirective](../../../src/app/ui/monto-input/monto-input.directive.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / numeric-input

- [ ] [NumericInputDirective](../../../src/app/ui/numeric-input/numeric-input.directive.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / option-row

- [ ] [OptionRowComponent](../../../src/app/ui/option-row/option-row.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / overlay

- [ ] [FinAcciones](../../../src/app/ui/overlay/fin-acciones.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [OverlayComponent](../../../src/app/ui/overlay/overlay.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / pager

- [ ] [PagerComponent](../../../src/app/ui/pager/pager.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / panel-derecho

- [ ] [PanelDerechoComponent](../../../src/app/ui/panel-derecho/panel-derecho.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [PanelSeccionComponent](../../../src/app/ui/panel-derecho/panel-derecho.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / saldo-no-confirmado

- [ ] [SaldoNoConfirmadoComponent](../../../src/app/shared/saldo-no-confirmado/saldo-no-confirmado.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / search-field

- [ ] [SearchFieldComponent](../../../src/app/ui/search-field/search-field.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / segmented

- [ ] [SegmentedComponent](../../../src/app/ui/segmented/segmented.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / select

- [ ] [UiSelectComponent](../../../src/app/ui/select/select.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / select-or-create

- [ ] [BotonDeAltaComponent](../../../src/app/ui/select-or-create/boton-de-alta.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [CancelarConEscape](../../../src/app/ui/select-or-create/boton-de-alta.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [UiSelectOrCreateComponent](../../../src/app/ui/select-or-create/select-or-create.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / selector-periodo

- [ ] [SelectorPeriodoComponent](../../../src/app/ui/selector-periodo/selector-periodo.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / sheet-panel

- [ ] [SheetPanelComponent](../../../src/app/ui/sheet-panel/sheet-panel.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / sin-acceso

- [ ] [SinAccesoComponent](../../../src/app/ui/sin-acceso/sin-acceso.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / skeleton

- [ ] [SkeletonComponent](../../../src/app/ui/skeleton/skeleton.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / alert

- [ ] [HlmAlertAction](../../../src/app/ui/helm/alert/src/lib/hlm-alert-action.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDescription](../../../src/app/ui/helm/alert/src/lib/hlm-alert-description.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertTitle](../../../src/app/ui/helm/alert/src/lib/hlm-alert-title.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlert](../../../src/app/ui/helm/alert/src/lib/hlm-alert.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / alert-dialog

- [ ] [HlmAlertDialogAction](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-action.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogCancel](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-cancel.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogContent](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogDescription](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-description.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogFooter](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-footer.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogHeader](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-header.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogMedia](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-media.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogOverlay](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-overlay.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogPortal](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-portal.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogTitle](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-title.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialogTrigger](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog-trigger.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAlertDialog](../../../src/app/ui/helm/alert-dialog/src/lib/hlm-alert-dialog.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / autocomplete

- [ ] [HlmAutocompleteContent](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocompleteEmpty](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-empty.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocompleteGroup](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocompleteInput](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-input.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmAutocompleteItem](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-item.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmAutocompleteLabel](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-label.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocompleteList](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-list.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocompletePortal](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-portal.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocompleteSearch](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-search.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocompleteSeparator](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-separator.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocompleteStatus](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete-status.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAutocomplete](../../../src/app/ui/helm/autocomplete/src/lib/hlm-autocomplete.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / avatar

- [ ] [HlmAvatarBadge](../../../src/app/ui/helm/avatar/src/lib/hlm-avatar-badge.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAvatarFallback](../../../src/app/ui/helm/avatar/src/lib/hlm-avatar-fallback.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAvatarGroupCount](../../../src/app/ui/helm/avatar/src/lib/hlm-avatar-group-count.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAvatarGroup](../../../src/app/ui/helm/avatar/src/lib/hlm-avatar-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAvatarImage](../../../src/app/ui/helm/avatar/src/lib/hlm-avatar-image.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmAvatar](../../../src/app/ui/helm/avatar/src/lib/hlm-avatar.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / badge

- [ ] [HlmBadge](../../../src/app/ui/helm/badge/src/lib/hlm-badge.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / button

- [ ] [HlmButton](../../../src/app/ui/helm/button/src/lib/hlm-button.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / calendar

- [ ] [HlmCalendarMulti](../../../src/app/ui/helm/calendar/src/lib/hlm-calendar-multi.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmCalendarRange](../../../src/app/ui/helm/calendar/src/lib/hlm-calendar-range.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmCalendar](../../../src/app/ui/helm/calendar/src/lib/hlm-calendar.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmMonthYearCalendar](../../../src/app/ui/helm/calendar/src/lib/hlm-month-year-calendar.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / card

- [ ] [HlmCardAction](../../../src/app/ui/helm/card/src/lib/hlm-card-action.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCardContent](../../../src/app/ui/helm/card/src/lib/hlm-card-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCardDescription](../../../src/app/ui/helm/card/src/lib/hlm-card-description.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCardFooter](../../../src/app/ui/helm/card/src/lib/hlm-card-footer.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCardHeader](../../../src/app/ui/helm/card/src/lib/hlm-card-header.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCardTitle](../../../src/app/ui/helm/card/src/lib/hlm-card-title.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCard](../../../src/app/ui/helm/card/src/lib/hlm-card.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / checkbox

- [ ] [HlmCheckbox](../../../src/app/ui/helm/checkbox/src/lib/hlm-checkbox.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / combobox

- [ ] [HlmComboboxChipInput](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-chip-input.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxChipRemove](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-chip-remove.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxChip](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-chip.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmComboboxChips](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-chips.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxContent](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxEmpty](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-empty.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxGroup](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxInput](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-input.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmComboboxItem](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-item.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmComboboxLabel](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-label.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxList](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-list.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxMultiple](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-multiple.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxPlaceholder](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-placeholder.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxPortal](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-portal.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxSeparator](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-separator.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxStatus](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-status.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxTrigger](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-trigger.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmComboboxValueTemplate](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-value-template.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxValue](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-value.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmComboboxValues](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox-values.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCombobox](../../../src/app/ui/helm/combobox/src/lib/hlm-combobox.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / command

- [ ] [HlmCommandDialog](../../../src/app/ui/helm/command/src/lib/hlm-command-dialog.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmCommandEmptyState](../../../src/app/ui/helm/command/src/lib/hlm-command-empty-state.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCommandEmpty](../../../src/app/ui/helm/command/src/lib/hlm-command-empty.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCommandGroupLabel](../../../src/app/ui/helm/command/src/lib/hlm-command-group-label.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCommandGroup](../../../src/app/ui/helm/command/src/lib/hlm-command-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCommandInput](../../../src/app/ui/helm/command/src/lib/hlm-command-input.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmCommandItem](../../../src/app/ui/helm/command/src/lib/hlm-command-item.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCommandList](../../../src/app/ui/helm/command/src/lib/hlm-command-list.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCommandSeparator](../../../src/app/ui/helm/command/src/lib/hlm-command-separator.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCommandShortcut](../../../src/app/ui/helm/command/src/lib/hlm-command-shortcut.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmCommand](../../../src/app/ui/helm/command/src/lib/hlm-command.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / date-picker

- [ ] [HlmDateMultiInput](../../../src/app/ui/helm/date-picker/src/lib/hlm-date-multi-input.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDatePickerAnchor](../../../src/app/ui/helm/date-picker/src/lib/hlm-date-picker-anchor.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDatePickerInput](../../../src/app/ui/helm/date-picker/src/lib/hlm-date-picker-input.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDatePickerMulti](../../../src/app/ui/helm/date-picker/src/lib/hlm-date-picker-multi.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDatePickerTrigger](../../../src/app/ui/helm/date-picker/src/lib/hlm-date-picker-trigger.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDatePicker](../../../src/app/ui/helm/date-picker/src/lib/hlm-date-picker.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDateRangeInput](../../../src/app/ui/helm/date-picker/src/lib/hlm-date-range-input.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDateRangePicker](../../../src/app/ui/helm/date-picker/src/lib/hlm-date-range-picker.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmMonthYearInput](../../../src/app/ui/helm/date-picker/src/lib/hlm-month-year-input.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmMonthYearPicker](../../../src/app/ui/helm/date-picker/src/lib/hlm-month-year-picker.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / dialog

- [ ] [HlmDialogClose](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-close.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDialogContent](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-content.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDialogDescription](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-description.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDialogFooter](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-footer.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDialogHeader](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-header.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDialogOverlay](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-overlay.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDialogPortal](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-portal.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDialogTitle](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-title.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDialogTrigger](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog-trigger.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDialog](../../../src/app/ui/helm/dialog/src/lib/hlm-dialog.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / dropdown-menu

- [ ] [HlmDropdownMenuCheckboxIndicator](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-checkbox-indicator.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDropdownMenuCheckbox](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-checkbox.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuCheckboxCdk](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-checkbox.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuFocusOnHover](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-focus-on-hover.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuGroup](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuItemSubIndicator](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-item-sub-indicator.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDropdownMenuItem](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-item.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuLabel](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-label.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuRadioIndicator](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-radio-indicator.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmDropdownMenuRadio](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-radio.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuRadioCdk](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-radio.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuSeparator](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-separator.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuShortcut](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-shortcut.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuSubTrigger](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-sub-trigger.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuSub](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-sub.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenuTrigger](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu-trigger.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmDropdownMenu](../../../src/app/ui/helm/dropdown-menu/src/lib/hlm-dropdown-menu.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / empty

- [ ] [HlmEmptyContent](../../../src/app/ui/helm/empty/src/lib/hlm-empty-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmEmptyDescription](../../../src/app/ui/helm/empty/src/lib/hlm-empty-description.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmEmptyHeader](../../../src/app/ui/helm/empty/src/lib/hlm-empty-header.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmEmptyMedia](../../../src/app/ui/helm/empty/src/lib/hlm-empty-media.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmEmptyTitle](../../../src/app/ui/helm/empty/src/lib/hlm-empty-title.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmEmpty](../../../src/app/ui/helm/empty/src/lib/hlm-empty.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / field

- [ ] [HlmFieldContent](../../../src/app/ui/helm/field/src/lib/hlm-field-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmFieldDescription](../../../src/app/ui/helm/field/src/lib/hlm-field-description.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmFieldError](../../../src/app/ui/helm/field/src/lib/hlm-field-error.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmFieldGroup](../../../src/app/ui/helm/field/src/lib/hlm-field-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmFieldLabel](../../../src/app/ui/helm/field/src/lib/hlm-field-label.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmFieldLegend](../../../src/app/ui/helm/field/src/lib/hlm-field-legend.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmFieldSeparator](../../../src/app/ui/helm/field/src/lib/hlm-field-separator.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmFieldSet](../../../src/app/ui/helm/field/src/lib/hlm-field-set.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmFieldTitle](../../../src/app/ui/helm/field/src/lib/hlm-field-title.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmField](../../../src/app/ui/helm/field/src/lib/hlm-field.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / input

- [ ] [HlmInput](../../../src/app/ui/helm/input/src/lib/hlm-input.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / input-group

- [ ] [HlmInputGroupAddon](../../../src/app/ui/helm/input-group/src/lib/hlm-input-group-addon.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmInputGroupButton](../../../src/app/ui/helm/input-group/src/lib/hlm-input-group-button.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmInputGroupInput](../../../src/app/ui/helm/input-group/src/lib/hlm-input-group-input.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmInputGroupText](../../../src/app/ui/helm/input-group/src/lib/hlm-input-group-text.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmInputGroupTextarea](../../../src/app/ui/helm/input-group/src/lib/hlm-input-group-textarea.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmInputGroup](../../../src/app/ui/helm/input-group/src/lib/hlm-input-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / kbd

- [ ] [HlmKbdGroup](../../../src/app/ui/helm/kbd/src/lib/hlm-kbd-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmKbd](../../../src/app/ui/helm/kbd/src/lib/hlm-kbd.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / label

- [ ] [HlmLabel](../../../src/app/ui/helm/label/src/lib/hlm-label.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / pagination

- [ ] [HlmNumberedPaginationQueryParams](../../../src/app/ui/helm/pagination/src/lib/hlm-numbered-pagination-query-params.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmNumberedPagination](../../../src/app/ui/helm/pagination/src/lib/hlm-numbered-pagination.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmPaginationContent](../../../src/app/ui/helm/pagination/src/lib/hlm-pagination-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPaginationEllipsis](../../../src/app/ui/helm/pagination/src/lib/hlm-pagination-ellipsis.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmPaginationItem](../../../src/app/ui/helm/pagination/src/lib/hlm-pagination-item.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPaginationLink](../../../src/app/ui/helm/pagination/src/lib/hlm-pagination-link.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPaginationNext](../../../src/app/ui/helm/pagination/src/lib/hlm-pagination-next.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmPaginationPrevious](../../../src/app/ui/helm/pagination/src/lib/hlm-pagination-previous.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmPagination](../../../src/app/ui/helm/pagination/src/lib/hlm-pagination.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / popover

- [ ] [HlmPopoverContent](../../../src/app/ui/helm/popover/src/lib/hlm-popover-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPopoverDescription](../../../src/app/ui/helm/popover/src/lib/hlm-popover-description.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPopoverHeader](../../../src/app/ui/helm/popover/src/lib/hlm-popover-header.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPopoverPortal](../../../src/app/ui/helm/popover/src/lib/hlm-popover-portal.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPopoverTitle](../../../src/app/ui/helm/popover/src/lib/hlm-popover-title.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPopoverTrigger](../../../src/app/ui/helm/popover/src/lib/hlm-popover-trigger.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmPopover](../../../src/app/ui/helm/popover/src/lib/hlm-popover.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / progress

- [ ] [HlmProgressIndicator](../../../src/app/ui/helm/progress/src/lib/hlm-progress-indicator.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmProgress](../../../src/app/ui/helm/progress/src/lib/hlm-progress.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / radio-group

- [ ] [HlmRadioGroup](../../../src/app/ui/helm/radio-group/src/lib/hlm-radio-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmRadioIndicator](../../../src/app/ui/helm/radio-group/src/lib/hlm-radio-indicator.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmRadio](../../../src/app/ui/helm/radio-group/src/lib/hlm-radio.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / scroll-area

- [ ] [HlmScrollArea](../../../src/app/ui/helm/scroll-area/src/lib/hlm-scroll-area.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / select

- [ ] [HlmSelectContent](../../../src/app/ui/helm/select/src/lib/hlm-select-content.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmSelectGroup](../../../src/app/ui/helm/select/src/lib/hlm-select-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectItem](../../../src/app/ui/helm/select/src/lib/hlm-select-item.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmSelectLabel](../../../src/app/ui/helm/select/src/lib/hlm-select-label.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectMultiple](../../../src/app/ui/helm/select/src/lib/hlm-select-multiple.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectPlaceholder](../../../src/app/ui/helm/select/src/lib/hlm-select-placeholder.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectPortal](../../../src/app/ui/helm/select/src/lib/hlm-select-portal.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectScrollDown](../../../src/app/ui/helm/select/src/lib/hlm-select-scroll-down.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmSelectScrollUp](../../../src/app/ui/helm/select/src/lib/hlm-select-scroll-up.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmSelectSeparator](../../../src/app/ui/helm/select/src/lib/hlm-select-separator.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectTrigger](../../../src/app/ui/helm/select/src/lib/hlm-select-trigger.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmSelectValueTemplate](../../../src/app/ui/helm/select/src/lib/hlm-select-value-template.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectValue](../../../src/app/ui/helm/select/src/lib/hlm-select-value.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectValuesContent](../../../src/app/ui/helm/select/src/lib/hlm-select-values-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelectValues](../../../src/app/ui/helm/select/src/lib/hlm-select-values.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSelect](../../../src/app/ui/helm/select/src/lib/hlm-select.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / separator

- [ ] [HlmSeparator](../../../src/app/ui/helm/separator/src/lib/hlm-separator.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / sheet

- [ ] [HlmSheetClose](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-close.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSheetContent](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-content.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmSheetDescription](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-description.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSheetFooter](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-footer.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSheetHeader](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-header.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSheetOverlay](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-overlay.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSheetPortal](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-portal.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSheetTitle](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-title.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSheetTrigger](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet-trigger.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSheet](../../../src/app/ui/helm/sheet/src/lib/hlm-sheet.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / sidebar

- [ ] [HlmSidebarContent](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarFooter](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-footer.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarGroupAction](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-group-action.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarGroupContent](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-group-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarGroupLabel](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-group-label.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarGroup](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarHeader](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-header.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarInput](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-input.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarInset](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-inset.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarMenuAction](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu-action.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarMenuBadge](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu-badge.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarMenuButton](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu-button.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarMenuItem](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu-item.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarMenuSkeleton](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu-skeleton.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmSidebarMenuSubButton](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu-sub-button.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarMenuSubItem](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu-sub-item.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarMenuSub](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu-sub.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarMenu](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-menu.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarRail](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-rail.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarSeparator](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-separator.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebarTrigger](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-trigger.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmSidebarWrapper](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar-wrapper.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSidebar](../../../src/app/ui/helm/sidebar/src/lib/hlm-sidebar.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / skeleton

- [ ] [HlmSkeleton](../../../src/app/ui/helm/skeleton/src/lib/hlm-skeleton.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / slider

- [ ] [HlmSlider](../../../src/app/ui/helm/slider/src/lib/hlm-slider.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / sonner

- [ ] [HlmToaster](../../../src/app/ui/helm/sonner/src/lib/hlm-toaster.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / spinner

- [ ] [HlmSpinner](../../../src/app/ui/helm/spinner/src/lib/hlm-spinner.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / switch

- [ ] [HlmSwitchThumb](../../../src/app/ui/helm/switch/src/lib/hlm-switch-thumb.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmSwitch](../../../src/app/ui/helm/switch/src/lib/hlm-switch.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / table

- [ ] [HlmCaption](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTable](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTableContainer](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTBody](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTd](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTFoot](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTh](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTHead](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTr](../../../src/app/ui/helm/table/src/lib/hlm-table.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / tabs

- [ ] [HlmTabsContentLazy](../../../src/app/ui/helm/tabs/src/lib/hlm-tabs-content-lazy.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTabsContent](../../../src/app/ui/helm/tabs/src/lib/hlm-tabs-content.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTabsList](../../../src/app/ui/helm/tabs/src/lib/hlm-tabs-list.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTabsPaginatedList](../../../src/app/ui/helm/tabs/src/lib/hlm-tabs-paginated-list.ts) — Primitiva reutilizada. Revisión pendiente.
- [ ] [HlmTabsTrigger](../../../src/app/ui/helm/tabs/src/lib/hlm-tabs-trigger.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmTabs](../../../src/app/ui/helm/tabs/src/lib/hlm-tabs.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / textarea

- [ ] [HlmTextarea](../../../src/app/ui/helm/textarea/src/lib/hlm-textarea.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / toggle

- [ ] [HlmToggle](../../../src/app/ui/helm/toggle/src/lib/hlm-toggle.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / toggle-group

- [ ] [HlmToggleGroupItem](../../../src/app/ui/helm/toggle-group/src/lib/hlm-toggle-group-item.ts) — Primitiva reutilizada · directiva. Revisión pendiente.
- [ ] [HlmToggleGroup](../../../src/app/ui/helm/toggle-group/src/lib/hlm-toggle-group.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / Spartan / tooltip

- [ ] [HlmTooltip](../../../src/app/ui/helm/tooltip/src/lib/hlm-tooltip.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / table-zone

- [ ] [TableZoneComponent](../../../src/app/ui/table-zone/table-zone.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / tarjeta-destacada

- [ ] [TarjetaDestacadaComponent](../../../src/app/ui/tarjeta-destacada/tarjeta-destacada.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / tira-de-pestanas

- [ ] [TiraDePestanasDirective](../../../src/app/ui/tira-de-pestanas/tira-de-pestanas.ts) — Primitiva reutilizada · directiva. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Componentes base / zona-de-carga

- [ ] [ZonaDeCargaComponent](../../../src/app/ui/zona-de-carga/zona-de-carga.ts) — Primitiva reutilizada. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Formularios de gestión

- [ ] [ManagementFormComponent](../../../src/app/features/management-form/management-form.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### no-encontrada

- [ ] [NoEncontradaComponent](../../../src/app/pages/no-encontrada/no-encontrada.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Reporte de problemas

- [ ] [BugReportButtonComponent](../../../src/app/features/bug-report/bug-report.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

### Sin acceso

- [ ] [SinSeccionComponent](../../../src/app/pages/sin-seccion/sin-seccion.ts) — Compartido por evaluar. Revisión pendiente.

Cierre del módulo: pendiente. Migraciones confirmadas: por determinar mediante revisión visual.

## Registro de hallazgos

Por cada defecto registrar componente, tamaño, tema, reproducción, evidencia, cambio requerido y estado. Separar los defectos funcionales de los visuales. Importación/exportación sigue aplazada; su presencia en el inventario no activa ese desarrollo.

| Componente             | Tamaño y tema | Hallazgo | Migración requerida | Evidencia | Estado  |
| ---------------------- | ------------- | -------- | ------------------- | --------- | ------- |
| Pendiente de recorrido | —             | —        | Por determinar      | —         | Abierto |
