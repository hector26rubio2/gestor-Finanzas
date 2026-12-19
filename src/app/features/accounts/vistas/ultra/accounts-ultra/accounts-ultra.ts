import { Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { PanelDerechoComponent, PanelSeccionComponent } from '@ui/panel-derecho';
import { AccountsFachada } from '../../../accounts.fachada';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { CuentasDetalleComponent } from '../../../componentes/cuentas-detalle/cuentas-detalle';
import { FormsModule } from '@angular/forms';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import type { Account } from '@core/state';
import { UiSelectComponent } from '@ui/select';
import { TarjetaDeCuentaComponent } from '../../../componentes/tarjeta-de-cuenta/tarjeta-de-cuenta';
import { GraficaDeFlujoComponent } from '../../../componentes/grafica-de-flujo/grafica-de-flujo';

@Component({
  selector: 'app-accounts-ultra',
  imports: [
    PanelDerechoComponent,
    PanelSeccionComponent,
    IndicadoresDeCuentasComponent,
    SaldoNoConfirmadoComponent,
    GraficaDeSaldosComponent,
    TarjetaDestacadaComponent,
    CuentasDetalleComponent,
    GraficaDeFlujoComponent,
    FormsModule,
    CarruselPaginasComponent,
    PaginaDirective,
    UiSelectOrCreateComponent,
    UiSelectComponent,
    TarjetaDeCuentaComponent,
  ],
  template: `
    <div class="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-4" data-slot="cuentas-area-principal">
      <fin-saldo-no-confirmado class="shrink-0" />
      <div
        class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4"
        data-slot="cuentas-y-tarjetas"
      >
        <section
          class="grid min-h-0 min-w-0 content-start gap-4 overflow-y-auto"
          data-slot="resumen-de-cuentas"
          data-responsive-charts
        >
          <fin-tarjeta-destacada
            class="flex min-h-0 flex-col justify-center"
            data-slot="saldo-total"
            [etiqueta]="i18n.t('accounts.total.label')"
            [cifra]="fachada.totalDisponible()"
          >
            <p class="mt-2 text-sm text-white/80">
              {{ i18n.t('accounts.total.debt', { amount: fachada.deudaTotal() }) }}
            </p>
          </fin-tarjeta-destacada>
          <div class="grid min-w-0 gap-4" data-slot="graficas">
            <fin-grafica-de-saldos
              [titulo]="i18n.t('accounts.chart.balancesTitle')"
              [opcion]="fachada.balancesOption()"
              [conDatos]="fachada.cuentasConDatos()"
              [vacio]="i18n.t('accounts.chart.empty')"
              [alto]="184"
            />
            <fin-cuentas-grafica-flujo [alto]="184" />
          </div>
        </section>

        <div class="flex min-h-0 min-w-0 flex-col gap-4" data-slot="columna-detalle">
          <section class="grid min-w-0 shrink-0 gap-2" data-tour="cuentas-tarjetas" data-slot="carrusel-de-cuentas">
            <div
              class="grid min-w-0 grid-cols-2 items-center gap-2"
              role="search"
              [attr.aria-label]="i18n.t('accounts.filters.ariaLabel')"
            >
              <fin-select-or-create
                class="min-w-0 [&_[data-slot=input-group]]:min-h-11"
                [options]="opcionesDeCuenta()"
                [value]="resultadoBuscado()"
                (valueChange)="elegirResultado($event)"
                [placeholder]="i18n.t('accounts.filters.search.placeholder')"
                [ariaLabel]="i18n.t('accounts.filters.search.label')"
                [ajustarAncho]="true"
              />
              <fin-select
                class="min-w-0 [&_[data-slot=select-trigger]]:min-h-11"
                [ngModel]="fachada.accountType()"
                (ngModelChange)="cambiarTipo($event)"
                [options]="fachada.book.accountTypeOptions()"
                [ariaLabel]="i18n.t('accounts.filters.type.label')"
              />
            </div>
            @if (fachada.elementosDelCarrusel().length) {
              <fin-carrusel-paginas
                [ariaLabel]="i18n.t('accounts.section.all')"
                [porVista]="2"
                [flechasLaterales]="true"
                [(pagina)]="pagina"
                [etiquetas]="nombres()"
              >
                @for (cuenta of fachada.elementosDelCarrusel(); track cuenta.id; let posicion = $index) {
                  <div finPagina class="p-1">
                    <fin-cuenta-tarjeta
                      [cuenta]="cuenta"
                      [posicion]="posicion"
                      [seleccionada]="fachada.elegida() === cuenta.id"
                      [conDetalle]="true"
                      (elegir)="elegirTarjeta($event)"
                      (verDetalle)="fachada.verDetalle($event)"
                    />
                  </div>
                }
              </fin-carrusel-paginas>
            } @else {
              <p class="rounded-card bg-card p-6 text-center text-sm text-muted-foreground" role="status">
                {{ i18n.t('accounts.section.accountsEmpty') }}
              </p>
            }
          </section>
          @if (fachada.elementosDelCarrusel().length) {
            <div class="relative min-h-0 min-w-0 overflow-y-auto">
              <section
                role="region"
                class="min-w-0 rounded-card bg-card p-6 shadow-card"
                data-slot="zona-detalle"
                [attr.aria-label]="fachada.cuentaSeleccionada()?.name ?? i18n.t('accounts.tablet.detail.label')"
              >
                <app-cuentas-detalle [soloActividad]="true" />
              </section>
            </div>
          }
        </div>
      </div>
    </div>
    <fin-panel-derecho [etiqueta]="i18n.t('accounts.panel.label')">
      <fin-panel-seccion [titulo]="i18n.t('accounts.panel.label')" icono="accounts">
        <div
          data-tour="cuentas-kpis"
          data-slot="indicadores"
          class="grid gap-3 [&_.truncate]:line-clamp-2 [&_.truncate]:break-words [&_.truncate]:whitespace-normal"
        >
          <fin-cuentas-indicadores />
        </div>
      </fin-panel-seccion>
    </fin-panel-derecho>
  `,
  host: { class: 'flex min-h-0 min-w-0 flex-1 items-stretch gap-4', 'data-slot': 'cuentas-ultra' },
})
export class AccountsUltraComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly nombres = computed(() => this.fachada.elementosDelCarrusel().map((cuenta) => cuenta.name));
  protected readonly pagina = signal(0);
  protected readonly resultadoBuscado = signal('');
  protected readonly opcionesDeCuenta = computed(() =>
    this.fachada.elementosDelCarrusel().map((cuenta) => ({
      value: cuenta.id,
      label: cuenta.name,
      description: this.i18n.t('form.account.type.' + cuenta.type) + (cuenta.lastFour ? ' · ' + cuenta.lastFour : ''),
    })),
  );

  protected elegirResultado(id: string): void {
    this.resultadoBuscado.set(id);
    if (!id) return;
    const cuentas = this.fachada.elementosDelCarrusel();
    const indice = cuentas.findIndex((cuenta) => cuenta.id === id);
    if (indice < 0) return;
    this.fachada.elegirEnHorizontal(cuentas[indice]);
    this.pagina.set(Math.min(indice, Math.max(0, cuentas.length - 2)));
  }

  protected cambiarTipo(tipo: 'all' | Account['type']): void {
    this.resultadoBuscado.set('');
    this.pagina.set(0);
    this.fachada.setAccountQuery('');
    this.fachada.setAccountType(tipo);
  }

  protected elegirTarjeta(cuenta: Account): void {
    if (this.resultadoBuscado() !== cuenta.id) this.resultadoBuscado.set('');
    this.fachada.elegirEnHorizontal(cuenta);
  }
}
