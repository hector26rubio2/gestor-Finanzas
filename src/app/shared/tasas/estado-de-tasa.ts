import { Component, computed, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import type { ApiExchangeRate } from '@core/api/exchange-rates.api';
import { I18nService } from '@core/i18n';
import { TasaDeCambio } from '@core/state/tasa-de-cambio';
import { PREFERENCES } from '@core/state/theme';
import { textoDeTasa } from '@core/utils/money';

const DECIMALES_DE_TASA = 12;

@Component({
  selector: 'fin-estado-de-tasa',
  imports: [HlmButton],
  templateUrl: './estado-de-tasa.html',
  host: { class: 'col-span-full flex flex-wrap items-center justify-between gap-2' },
})
export class EstadoDeTasaComponent {
  readonly valor = input<number | null>(null);
  readonly exacta = input<string | undefined>(undefined);
  readonly corregida = output<ApiExchangeRate>();

  readonly i18n = inject(I18nService);
  readonly tasa = inject(TasaDeCambio);
  private readonly preferencias = inject(PREFERENCES);

  readonly mensaje = computed(() => {
    const consulta = this.tasa.consulta();
    if (consulta.fase === 'inactiva') return '';
    if (consulta.fase === 'cargando') return this.i18n.t('form.exchangeRate.loading');
    if (consulta.fase === 'sinDato') return this.i18n.t(consulta.clave);
    const { from, to, rate, asOf, source } = consulta.tasa;
    return this.i18n.t(`form.exchangeRate.source.${source}`, { from, to, rate: this.formateada(rate), date: asOf });
  });

  fechaCorregible(): string | null {
    const consulta = this.tasa.consulta();
    const valor = this.valor();
    if (!this.tasa.puedeCorregir() || !valor || valor <= 0) return null;
    if (consulta.fase === 'inactiva' || consulta.fase === 'cargando') return null;
    if (consulta.fase === 'lista' && Number(consulta.tasa.rate) === valor) return null;
    return consulta.par.date;
  }

  async guardar(): Promise<void> {
    const valor = this.valor();
    if (!valor) return;
    const guardada = await this.tasa.corregir(textoDeTasa(valor, this.exacta()));
    if (guardada) this.corregida.emit(guardada);
  }

  private formateada(rate: string): string {
    return new Intl.NumberFormat(this.preferencias().locale, { maximumFractionDigits: DECIMALES_DE_TASA }).format(
      Number(rate),
    );
  }
}
