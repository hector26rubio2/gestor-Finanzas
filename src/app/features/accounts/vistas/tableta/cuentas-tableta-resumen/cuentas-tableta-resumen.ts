import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { AccountsFachada } from '../../../accounts.fachada';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';

@Component({
  selector: 'app-cuentas-tableta-resumen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CarruselPaginasComponent, PaginaDirective, TarjetaDestacadaComponent, IndicadoresDeCuentasComponent],
  host: {
    class: 'grid min-w-0 shrink-0 grid-cols-[repeat(2,minmax(0,1fr))] items-stretch gap-2 sm:gap-3',
    'data-slot': 'resumen-de-cuentas',
  },
  template: `
    <fin-tarjeta-destacada
      class="[&_[data-slot=cifra-destacada]]:text-[clamp(1rem,calc((100cqw-1.5rem)/(var(--cifras)*0.62)),1.45rem)]!"
      [class]="
        compacto()
          ? 'grid! grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_2.75rem] grid-rows-[repeat(2,auto)] content-center items-center gap-x-2 px-3! py-1! [&>div.relative.flex]:contents [&>div.relative.flex>p]:relative [&>div.relative.flex>p]:col-start-1 [&>div.relative.flex>p]:row-start-1 [&>div.relative.flex>p]:text-xs [&>div.relative:not(.flex)]:col-start-1 [&>div.relative:not(.flex)]:row-start-2 [&_[data-slot=cifra-destacada]]:col-start-2 [&_[data-slot=cifra-destacada]]:row-span-2 [&_[data-slot=cifra-destacada]]:row-start-1 [&_[data-slot=cifra-destacada]]:mt-0 [&_[data-slot=cifra-destacada]]:text-end [&_[data-slot=cifra-destacada]]:text-[clamp(0.875rem,calc(42cqw/(var(--cifras)*0.62)),1.375rem)]! [&_[data-slot=alternar-cifras]]:relative [&_[data-slot=alternar-cifras]]:col-start-3 [&_[data-slot=alternar-cifras]]:row-span-2 [&_[data-slot=alternar-cifras]]:row-start-1 [&_[data-slot=alternar-cifras]]:m-0'
          : 'flex flex-col justify-center px-3! py-2.5!'
      "
      data-slot="saldo-total"
      [etiqueta]="fachada.i18n.t('accounts.total.label')"
      [cifra]="fachada.totalDisponible()"
    >
      <p class="break-words text-xs leading-snug text-white/80" [class.mt-1]="!compacto()">
        {{ fachada.i18n.t('accounts.total.debt', { amount: fachada.deudaTotal() }) }}
      </p>
    </fin-tarjeta-destacada>

    <fin-carrusel-paginas
      class="self-center [&_fin-indicador]:grid [&_fin-indicador]:h-full [&_fin-indicador]:items-center [&_fin-indicador]:border [&_fin-indicador]:border-border/45"
      [class]="
        compacto()
          ? '[&_fin-indicador]:px-2! [&_fin-indicador]:py-1! [&_fin-indicador>div]:grid! [&_fin-indicador>div]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] [&_fin-indicador>div]:items-center [&_fin-indicador>div>div:first-child>span:first-child]:size-4 [&_[data-slot=pista-del-indicador]]:mt-0!'
          : 'border-s border-border/70 ps-2 [&_fin-indicador>div>div:first-child]:justify-center'
      "
      data-tour="cuentas-kpis"
      data-slot="indicadores"
      [ariaLabel]="fachada.i18n.t('accounts.carousel.accounts')"
      [etiquetas]="etiquetas()"
    >
      @for (posicion of posiciones; track posicion) {
        <div finPagina class="grid items-stretch text-center" [class]="compacto() ? 'min-h-11' : 'min-h-[5.75rem]'">
          <fin-cuentas-indicadores [desde]="posicion" [cantidad]="1" [compacto]="true" disposicion="apilada" />
        </div>
      }
    </fin-carrusel-paginas>
  `,
})
export class CuentasTabletaResumenComponent {
  readonly compacto = input(false);
  protected readonly fachada = inject(AccountsFachada);
  protected readonly posiciones = [2, 3, 4, 5] as const;
  protected readonly etiquetas = computed(() => [
    this.fachada.i18n.t('accounts.kpi.count.label'),
    this.fachada.i18n.t('accounts.kpi.nextDue.label'),
    this.fachada.i18n.t('accounts.kpi.mostUsed.label'),
    this.fachada.i18n.t('accounts.kpi.overextended.label'),
  ]);
}
