import { Component, inject, input } from '@angular/core';
import { IndicadorComponent } from '@ui/indicador';
import { AccountsFachada } from '../../accounts.fachada';

@Component({
  selector: 'fin-cuentas-indicadores',
  imports: [IndicadorComponent],
  host: { class: 'contents' },
  template: `
    @if (visible(0)) {
      <fin-indicador
        [disposicion]="disposicion()"
        [compacto]="compacto()"
        [etiqueta]="fachada.i18n.t('accounts.kpi.available.label')"
        icono="wallet"
        tono="exito"
        [valor]="fachada.totalDisponible()"
        [pista]="fachada.i18n.t('accounts.kpi.available.hint')"
        [serie]="fachada.availableSeries()"
        [variacion]="fachada.variacion(fachada.availableSeries())"
        [comparacion]="fachada.availableSeries().length > 1 ? fachada.historiaEtiqueta() : ''"
      />
    }
    @if (visible(1)) {
      <fin-indicador
        [disposicion]="disposicion()"
        [compacto]="compacto()"
        [etiqueta]="fachada.i18n.t('accounts.kpi.debt.label')"
        icono="trendDown"
        [valor]="fachada.deudaTotal()"
        [pista]="fachada.i18n.t('accounts.kpi.debt.hint')"
        [serie]="fachada.debtSeries()"
        [variacion]="fachada.variacion(fachada.debtSeries())"
        [comparacion]="fachada.debtSeries().length > 1 ? fachada.historiaEtiqueta() : ''"
        [subirEsBueno]="false"
      />
    }
    @if (visible(2)) {
      <fin-indicador
        [disposicion]="disposicion()"
        [compacto]="compacto()"
        [etiqueta]="fachada.i18n.t('accounts.kpi.count.label')"
        icono="accounts"
        [valor]="fachada.cantidadDeCuentas().toString()"
        [pista]="fachada.i18n.t('accounts.kpi.count.hint')"
      />
    }
    @if (visible(3)) {
      @let due = fachada.nextDue();
      <fin-indicador
        [disposicion]="disposicion()"
        [compacto]="compacto()"
        [etiqueta]="fachada.i18n.t('accounts.kpi.nextDue.label')"
        icono="calendar"
        tono="aviso"
        [valor]="due ? due.account.name : fachada.i18n.t('accounts.kpi.none')"
        [pista]="
          due
            ? fachada.i18n.t('accounts.kpi.nextDue.hint', { days: due.days, date: due.date })
            : fachada.i18n.t('accounts.kpi.nextDue.empty')
        "
      />
    }
    @if (visible(4)) {
      @let used = fachada.mostUsed();
      <fin-indicador
        [disposicion]="disposicion()"
        [compacto]="compacto()"
        [etiqueta]="fachada.i18n.t('accounts.kpi.mostUsed.label')"
        icono="accounts"
        [valor]="used ? used.account.name : fachada.i18n.t('accounts.kpi.none')"
        [pista]="
          used
            ? fachada.i18n.t('accounts.kpi.mostUsed.hint', { count: used.movements })
            : fachada.i18n.t('accounts.kpi.mostUsed.empty')
        "
      />
    }
    @if (visible(5)) {
      @let over = fachada.mostOverextended();
      <fin-indicador
        [disposicion]="disposicion()"
        [compacto]="compacto()"
        [etiqueta]="fachada.i18n.t('accounts.kpi.overextended.label')"
        icono="warning"
        [tono]="over && over.percent > fachada.healthyPercent ? 'peligro' : 'exito'"
        [valor]="over ? over.account.name + ' · ' + over.percent + '%' : fachada.i18n.t('accounts.kpi.none')"
        [pista]="
          over
            ? fachada.i18n.t(
                over.overHealthyPoints > 0 ? 'accounts.kpi.overextended.above' : 'accounts.kpi.overextended.below',
                {
                  points: over.overHealthyPoints < 0 ? -over.overHealthyPoints : over.overHealthyPoints,
                  healthy: fachada.healthyPercent,
                }
              )
            : fachada.i18n.t('accounts.kpi.overextended.empty')
        "
      />
    }
  `,
})
export class IndicadoresDeCuentasComponent {
  readonly compacto = input(false);
  protected readonly fachada = inject(AccountsFachada);
  readonly desde = input(0);
  readonly cantidad = input(6);
  readonly disposicion = input<'horizontal' | 'apilada'>('horizontal');

  protected visible(posicion: number): boolean {
    return posicion >= this.desde() && posicion < this.desde() + this.cantidad();
  }
}
