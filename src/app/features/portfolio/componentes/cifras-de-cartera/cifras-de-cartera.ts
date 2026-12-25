import { Component, computed, inject } from '@angular/core';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'app-cifras-de-cartera',
  imports: [ZonaDeCargaComponent],
  host: { class: 'block min-w-0 shrink-0', 'data-slot': 'indicadores' },
  template: `
    <fin-zona-de-carga
      tipo="kpi"
      [filas]="4"
      [cargando]="fachada.cargando()"
      [hayDatos]="fachada.hayInversiones()"
      [vacioEnContenido]="true"
    >
      <dl class="grid grid-cols-2 gap-3.5 min-[900px]:grid-cols-4" data-tour="inversiones-kpis">
        @for (cifra of cifras(); track cifra.etiqueta) {
          <div class="@container min-w-0 rounded-card bg-card px-4 py-3.5 shadow-card" data-slot="cifra">
            <dt class="text-xs text-muted-foreground">{{ cifra.etiqueta }}</dt>
            <dd
              class="text-[clamp(1rem,11cqi,1.5rem)] leading-snug font-bold tabular-nums wrap-anywhere"
              [class]="cifra.clase"
            >
              {{ cifra.valor }}
            </dd>
            <dd class="text-xs text-muted-foreground wrap-anywhere">{{ cifra.pista }}</dd>
          </div>
        }
      </dl>
    </fin-zona-de-carga>
  `,
})
export class CifrasDeCarteraComponent {
  protected readonly fachada = inject(PortfolioFachada);
  private readonly i18n = this.fachada.i18n;
  protected readonly cifras = computed(() => [
    {
      etiqueta: this.i18n.t('portfolio.overview.netWorth'),
      valor: this.fachada.cifraDePatrimonio(this.fachada.patrimonioNeto()),
      pista: this.i18n.t('portfolio.overview.hint'),
      clase: '',
    },
    {
      etiqueta: this.i18n.t('portfolio.kpi.available.label'),
      valor: this.fachada.cifraDePatrimonio(this.fachada.patrimonioLiquido()),
      pista: this.i18n.t('portfolio.kpi.available.hint'),
      clase: '',
    },
    {
      etiqueta: this.i18n.t('portfolio.kpi.investments.label'),
      valor: this.fachada.dinero(this.fachada.investmentValue()),
      pista: this.fachada.valueHint(),
      clase: '',
    },
    {
      etiqueta: this.i18n.t('portfolio.kpi.gain.label'),
      valor: this.fachada.ganancia(),
      pista: this.fachada.pistaDeGanancia(),
      clase: this.fachada.claseDeGanancia(),
    },
  ]);
}
