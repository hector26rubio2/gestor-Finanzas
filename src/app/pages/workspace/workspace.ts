import { HlmButton } from '@spartan-ng/helm/button';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MovementsBookService } from '@shared/movements';
import { AccionesDeSeccionDirective } from '@shared/acciones-de-seccion';
import { HeaderActionsService } from '@shared/header-actions.service';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { AccountFormComponent } from '@features/account-form';
import { InvestmentOperationComponent } from '@features/investment-operation';
import { InvestmentValuationComponent } from '@features/investment-valuation';
import { BalanceTransferComponent } from '@shared/balance-transfer/balance-transfer';
import { ManagementFormComponent } from '@features/management-form';
import { IconComponent } from '@ui/icon';
import { ListaYDetalleComponent } from '@ui/lista-y-detalle';
import { SinAccesoComponent } from '@ui/sin-acceso';
import { P } from '@core/modelo';
import { CAPABILITIES, FEATURES, AppStore } from '@core/state';
import { InspectorComponent } from './inspector/inspector';
import { I18nService } from '@core/i18n';
import { Pantalla } from '@ui/pantalla';

const paginasConMeta = [
  'movements',
  'calendar',
  'accounts',
  'people',
  'portfolio',
  'planning',
  'import',
  'reports',
  'notifications',
  'admin',
  'settings',
] as const;

const paginasConAccionesEnCabecera: readonly string[] = [
  'movements',
  'calendar',
  'accounts',
  'people',
  'portfolio',
  'planning',
  'reports',
  'notifications',
];

@Component({
  imports: [
    HlmButton,
    RouterOutlet,
    InspectorComponent,
    ListaYDetalleComponent,
    AccountFormComponent,
    ManagementFormComponent,
    InvestmentOperationComponent,
    InvestmentValuationComponent,
    BalanceTransferComponent,
    SinAccesoComponent,
    IconComponent,
    NgTemplateOutlet,
    AccionesDeSeccionDirective,
  ],
  templateUrl: './workspace.html',
})
export class WorkspaceComponent {
  readonly Math = Math;
  readonly i18n = inject(I18nService);
  readonly store = inject(AppStore);
  readonly movementsBook = inject(MovementsBookService);
  readonly features = inject(FEATURES);
  private readonly capabilities = inject(CAPABILITIES);
  readonly P = P;
  private readonly bloquesPorVista: Readonly<Record<string, readonly string[]>> = {
    reports: [
      P.reportes.comparativo.ver,
      P.reportes.categorias.ver,
      P.reportes.tendencia.ver,
      P.reportes.deuda.ver,
      P.reportes.patrimonio.ver,
      P.reportes.hallazgos.ver,
      P.reportes.exportar,
    ],
    planning: [
      P.planificacion.deudas.ver,
      P.planificacion.compras.ver,
      P.planificacion.vacaciones.ver,
      P.planificacion.inversiones.ver,
    ],
  };

  readonly sinNingunBloque = computed(() => {
    const bloques = this.bloquesPorVista[this.page()];
    return !!bloques && !bloques.some((codigo) => this.can(codigo));
  });

  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }
  private route = inject(ActivatedRoute);
  private readonly pantalla = inject(Pantalla);
  readonly tabletaApaisada = computed(
    () => this.pantalla.dispositivo() === 'tableta' && this.pantalla.orientacion() === 'horizontal',
  );
  readonly columnasFijas = computed(
    () =>
      this.tabletaApaisada() ||
      (this.pantalla.dispositivo() === 'tableta' && ['accounts', 'people', 'portfolio'].includes(this.page())) ||
      ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()),
  );
  protected readonly patrimonioEnTableta = computed(
    () => this.page() === 'portfolio' && this.pantalla.dispositivo() === 'tableta',
  );
  protected readonly cuentasEnTabletaVertical = computed(
    () => this.page() === 'accounts' && this.pantalla.dispositivo() === 'tableta' && !this.tabletaApaisada(),
  );
  readonly page = computed(() => this.route.snapshot.url[0]?.path ?? 'movements');
  protected readonly detalleMovimientoEnPanel = computed(
    () => this.page() === 'movements' && ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()),
  );
  protected readonly detalleCuentaCompleto = computed(
    () => this.page() === 'accounts' && ['tableta', 'escritorio', 'ultra'].includes(this.pantalla.dispositivo()),
  );
  protected readonly inspectorCompactoEnTableta = computed(() => {
    const tipo = this.store.inspector()?.type;
    return (
      this.page() === 'calendar' ||
      (this.page() === 'accounts' && (tipo === 'account' || tipo === 'card' || tipo === 'movement')) ||
      (this.page() === 'people' && tipo === 'person') ||
      (this.page() === 'portfolio' && tipo === 'investment')
    );
  });
  protected readonly detallePersonaEnUltra = computed(
    () => this.page() === 'people' && ['tableta', 'escritorio', 'ultra'].includes(this.pantalla.dispositivo()),
  );
  readonly accionesEnCabecera = computed(() => paginasConAccionesEnCabecera.includes(this.page()));
  readonly meta = computed(() => {
    const page = (paginasConMeta as readonly string[]).includes(this.page()) ? this.page() : 'movements';
    return {
      title: this.i18n.t(`workspace.labels.${page}.title`),
      description: this.i18n.t(`workspace.labels.${page}.description`),
    };
  });
  private readonly headerActions = inject(HeaderActionsService);
  exportMovements(): void {
    this.headerActions.exportMovements()?.();
  }
  importMovements(): void {
    this.headerActions.importMovements()?.();
  }

  readonly puedeMarcarTodas = this.headerActions.puedeMarcarTodas;
  readonly plantillaDePagina = this.headerActions.plantillaDePagina;

  readAll(): void {
    this.headerActions.readAll()?.();
  }
}
