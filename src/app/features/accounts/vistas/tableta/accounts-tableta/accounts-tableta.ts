import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { AccountsFachada } from '../../../accounts.fachada';
import { CuentasDetalleComponent } from '../../../componentes/cuentas-detalle/cuentas-detalle';
import { GraficaDeFlujoComponent } from '../../../componentes/grafica-de-flujo/grafica-de-flujo';
import { SelectorDeCuentasComponent } from '../../../componentes/selector-de-cuentas/selector-de-cuentas';
import { CuentasTabletaMovimientosComponent } from '../cuentas-tableta-movimientos/cuentas-tableta-movimientos';
import { CuentasTabletaResumenComponent } from '../cuentas-tableta-resumen/cuentas-tableta-resumen';

@Component({
  selector: 'app-accounts-tableta',
  imports: [
    SaldoNoConfirmadoComponent,
    CuentasTabletaResumenComponent,
    SelectorDeCuentasComponent,
    GraficaDeSaldosComponent,
    GraficaDeFlujoComponent,
    CarruselPaginasComponent,
    PaginaDirective,
    CuentasTabletaMovimientosComponent,
    CuentasDetalleComponent,
  ],
  templateUrl: './accounts-tableta.html',
  styles: `
    @media (max-height: 949px) {
      [data-orientacion='vertical'] {
        contain: paint;
        overflow-y: auto;
      }

      [data-orientacion='vertical'] > [data-slot='zona-detalle'] {
        min-height: 28rem;
        flex-shrink: 0;
      }
    }
  `,
  host: {
    class: 'flex min-h-0 min-w-0 flex-1 flex-col',
    'data-slot': 'cuentas-tableta',
  },
})
export class AccountsTabletaComponent {
  protected readonly fachada = inject(AccountsFachada);
  private readonly selectorCuentas = viewChild('selectorCuentas', { read: ElementRef<HTMLElement> });
  private readonly altoDelSelector = signal(240);
  protected readonly altoDeLaGrafica = computed(() => Math.max(120, this.altoDelSelector() - 4));

  private readonly medirGraficas = afterRenderEffect((limpiar) => {
    if (!this.fachada.horizontal()) return;
    const selector = this.selectorCuentas()?.nativeElement;
    if (!selector) return;
    const medir = () => this.altoDelSelector.set(selector.clientHeight);
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(medir);
    observador.observe(selector);
    limpiar(() => observador.disconnect());
  });
  protected readonly etiquetasDeGraficas = computed(() => [
    this.fachada.i18n.t('accounts.chart.balancesTitle'),
    this.fachada.flujoTitulo(),
  ]);
  protected readonly cuentaVisible = computed(() =>
    this.fachada.filteredAccounts().find((cuenta) => cuenta.id === this.fachada.elegida()),
  );

  private readonly elegirPrimeraEnVertical = effect(() => {
    // Horizontal already maintains selection in the façade.
    if (this.fachada.horizontal() || this.cuentaVisible()) return;
    const primera = this.fachada.elementosDelCarrusel()[0];
    // La selección inicial de la tabla no debe cerrar un abono abierto por un atajo.
    if (primera) untracked(() => this.fachada.filterByAccount(primera.id));
  });
}
