import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { SIN_DATO, presentacionDeInstrumento, variacionDeInversion } from '@shared/utils';
import { IconComponent } from '@ui/icon';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-detalle',
  imports: [HlmButton, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'detalle-de-inversion' },
  template: `
    @if (fachada.inversionElegida(); as inversion) {
      <section class="grid gap-3 rounded-card bg-card p-4 shadow-card">
        <header class="flex items-center gap-3">
          <span
            class="grid size-11 shrink-0 place-items-center rounded-xl"
            [class]="instrumento(inversion.type).tinte"
            aria-hidden="true"
            ><fin-icon [name]="instrumento(inversion.type).icono" class="[--icon-size:22px]"
          /></span>
          <div class="grid min-w-0 flex-1">
            <h2 class="text-base leading-tight font-bold wrap-anywhere">{{ inversion.name }}</h2>
            <span class="text-sm text-muted-foreground wrap-anywhere">{{ subtitulo() }}</span>
          </div>
        </header>
        <div>
          <span class="text-sm text-muted-foreground">{{ i18n.t('portfolio.column.value') }}</span>
          <strong class="block text-2xl font-bold tabular-nums wrap-anywhere">{{
            fachada.dinero(inversion.value, inversion.currency)
          }}</strong>
        </div>
        <dl class="grid divide-y divide-border text-sm">
          @for (dato of datos(); track dato.etiqueta) {
            <div class="flex items-baseline justify-between gap-3 py-2.5">
              <dt class="text-muted-foreground">{{ dato.etiqueta }}</dt>
              <dd class="text-end font-semibold tabular-nums wrap-anywhere" [class]="dato.clase">{{ dato.valor }}</dd>
            </div>
          }
        </dl>
        @if (fachada.puedeEditar()) {
          <div class="grid grid-cols-2 gap-2" data-slot="acciones-de-inversion">
            <button
              hlmBtn
              type="button"
              class="min-h-11 gap-2 rounded-xl font-semibold"
              data-slot="registrar-operacion"
              (click)="fachada.registrar('investment-operation', inversion.id)"
            >
              <fin-icon name="plus" />{{ i18n.t('portfolio.detail.operation') }}
            </button>
            <button
              hlmBtn
              variant="secondary"
              type="button"
              class="min-h-11 gap-2 rounded-xl font-semibold"
              data-slot="registrar-valorizacion"
              (click)="fachada.registrar('investment-valuation', inversion.id)"
            >
              <fin-icon name="trendUp" />{{ i18n.t('portfolio.detail.valuation') }}
            </button>
          </div>
        }
        <button
          hlmBtn
          variant="ghost"
          type="button"
          class="min-h-11 rounded-xl text-primary"
          data-slot="abrir-ficha"
          (click)="fachada.abrirFicha(inversion.id)"
        >
          {{ i18n.t('portfolio.detail.open') }}<fin-icon name="next" />
        </button>
      </section>
    } @else {
      <p class="rounded-card bg-card p-6 text-center text-sm text-muted-foreground shadow-card">
        {{ i18n.t('portfolio.detail.empty') }}
      </p>
    }
  `,
})
export class CarteraDetalleComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly i18n = this.fachada.i18n;
  protected readonly instrumento = presentacionDeInstrumento;
  protected readonly subtitulo = computed(() => {
    const inversion = this.fachada.inversionElegida();
    if (!inversion) return '';
    return [
      inversion.institution,
      this.fachada.instrumento(inversion.type),
      inversion.isActive === false ? this.i18n.t('portfolio.archive.archived') : '',
    ]
      .filter(Boolean)
      .join(' · ');
  });
  protected readonly datos = computed(() => {
    const inversion = this.fachada.inversionElegida();
    if (!inversion) return [];
    const { clase } = variacionDeInversion(inversion.value, inversion.cost, inversion.sinValoracion);
    const conCosto = inversion.cost !== 0;
    return [
      {
        etiqueta: this.i18n.t('portfolio.column.cost'),
        valor: conCosto
          ? this.fachada.dinero(inversion.cost, inversion.currency)
          : this.i18n.t('portfolio.value.noCost'),
        clase: '',
      },
      ...(conCosto
        ? [
            {
              etiqueta: this.i18n.t('portfolio.kpi.gain.label'),
              valor: this.fachada.conSigno(inversion.value - inversion.cost, inversion.currency),
              clase,
            },
            {
              etiqueta: this.i18n.t('portfolio.column.return'),
              valor: this.fachada.rendimientoDe(inversion.value, inversion.cost),
              clase,
            },
          ]
        : []),
      {
        etiqueta: this.i18n.t('portfolio.column.risk'),
        valor: [inversion.risk, inversion.liquidity].filter(Boolean).join(' · ') || SIN_DATO,
        clase: '',
      },
    ];
  });
}
