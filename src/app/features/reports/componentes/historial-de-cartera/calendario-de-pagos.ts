import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { HlmButton } from '@spartan-ng/helm/button';
import { UiSelectComponent } from '@ui/select';
import type { HistorialPorPersona } from '../../dominio/historial-de-cartera';
import { diasDeCalendarioDePagos } from './dias-de-calendario-de-pagos';

@Component({
  selector: 'fin-calendario-de-pagos-en-cartera',
  imports: [FormsModule, HlmButton, UiSelectComponent],
  templateUrl: './calendario-de-pagos.html',
  host: { class: 'block min-w-0', 'data-slot': 'cartera-calendario-de-pagos' },
})
export class CalendarioDePagosComponent {
  readonly persona = input.required<HistorialPorPersona>();
  readonly desde = input.required<string>();
  readonly hasta = input.required<string>();
  private readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  protected readonly t = (clave: string, params?: Record<string, string | number>) =>
    this.i18n.t('reports.explorer.cartera.' + clave, params);
  protected readonly mes = linkedSignal(
    () => this.persona().actividad[0]?.fecha.slice(0, 7) ?? this.persona().cierres.at(-1)?.mes ?? '',
  );
  protected readonly meses = computed(() => {
    const formato = new Intl.DateTimeFormat(this.store.preferences().locale, {
      year: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    });
    return this.persona().cierres.map(({ mes }) => ({
      value: mes,
      label: formato.format(new Date(mes + '-01T12:00:00Z')),
    }));
  });
  protected readonly calendario = computed(() =>
    diasDeCalendarioDePagos(this.mes(), this.desde(), this.hasta(), this.persona().actividad),
  );
  protected readonly espacios = computed(() => Array.from({ length: this.calendario().desplazamiento }));
  protected readonly diasEnMes = computed(() => this.calendario().dias.filter((dia) => !!dia.actividad));
  protected readonly seleccion = linkedSignal(() => this.diasEnMes().at(-1)?.fecha ?? '');
  protected readonly elegida = computed(() => this.diasEnMes().find((dia) => dia.fecha === this.seleccion()) ?? null);
  protected readonly diasDeSemana = computed(() => {
    const formato = new Intl.DateTimeFormat(this.store.preferences().locale, { weekday: 'short', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, n) => formato.format(new Date(Date.UTC(2024, 0, n + 1, 12))));
  });
  protected readonly detalleSinFrecuencia = computed(() => {
    const frecuencia = this.persona().diasEntrePagos;
    return frecuencia === null ? '—' : this.t('dias', { cantidad: Math.round(frecuencia) });
  });

  protected importe(valor: number): string {
    return this.store.money(valor, this.persona().moneda);
  }

  protected etiquetaDeFecha(fecha: string): string {
    return new Intl.DateTimeFormat(this.store.preferences().locale, {
      dateStyle: 'full',
      timeZone: 'UTC',
    }).format(new Date(fecha + 'T12:00:00Z'));
  }
}
