import { Component, inject, input } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { I18nService } from '@core/i18n';
import { SIN_DATO } from '@shared/utils';
import { ChartComponent } from '@ui/chart';
import { EmptyStateComponent } from '@ui/empty-state';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { type ClaveDeReporte, ReportsFachada } from '../../reports.fachada';

@Component({
  selector: 'fin-reporte',
  imports: [ChartComponent, EmptyStateComponent, HlmCard, SaldoNoConfirmadoComponent],
  templateUrl: './reporte.html',
  host: { class: 'block min-w-0', '[attr.data-reporte]': 'clave()' },
})
export class ReporteComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly sinDato = SIN_DATO;
  readonly clave = input.required<ClaveDeReporte>();
  readonly altura = input(220);
  readonly conTabla = input(false);
  readonly plano = input(false);
  readonly movil = input(false);
}
