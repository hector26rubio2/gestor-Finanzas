import { Component, inject, input } from '@angular/core';
import { IndicadorComponent } from '@ui/indicador';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'fin-cartera-indicadores',
  imports: [IndicadorComponent, ZonaDeCargaComponent],
  host: { class: 'block min-w-0', 'data-slot': 'indicadores' },
  template: `
    <fin-zona-de-carga
      tipo="kpi"
      [filas]="3"
      [cargando]="fachada.cargando()"
      [hayDatos]="fachada.hayInversiones()"
      [vacioEnContenido]="true"
    >
      <div data-tour="inversiones-kpis" class="grid gap-3 [&_.truncate]:whitespace-normal" [class]="clase()">
        <fin-indicador
          data-slot="kpi-patrimonio-liquido"
          [etiqueta]="fachada.i18n.t('portfolio.kpi.available.label')"
          icono="wallet"
          [valor]="fachada.store.money(fachada.store.available() - fachada.store.debt())"
          [pista]="fachada.i18n.t('portfolio.kpi.available.hint')"
        />
        <fin-indicador
          [etiqueta]="fachada.i18n.t('portfolio.kpi.investments.label')"
          icono="portfolio"
          [valor]="fachada.store.money(fachada.investmentValue())"
          [pista]="fachada.valueHint()"
        />
        <fin-indicador
          [etiqueta]="fachada.i18n.t('portfolio.kpi.gain.label')"
          [icono]="fachada.gainIcon()"
          [tono]="fachada.gainTone() === 'danger' ? 'peligro' : 'exito'"
          [valor]="fachada.store.money(fachada.investmentGain())"
          [pista]="fachada.i18n.t('portfolio.kpi.gain.hint', { rate: fachada.investmentReturn() })"
        />
      </div>
    </fin-zona-de-carga>
  `,
})
export class IndicadoresDeCarteraComponent {
  protected readonly fachada = inject(PortfolioFachada);
  readonly columnas = input<1 | 3>(3);
  protected clase(): string {
    return this.columnas() === 3 ? 'grid-cols-3' : 'grid-cols-1';
  }
}
