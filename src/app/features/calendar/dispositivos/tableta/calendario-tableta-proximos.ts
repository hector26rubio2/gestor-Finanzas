import { Component, computed, inject } from '@angular/core';
import { CalendarFachada } from '../../calendar-fachada';
import { cifraDeCelda, proximosDias, resumenDelDia } from './calendario-tableta-logica';

@Component({
  selector: 'app-calendario-tableta-proximos',
  host: { class: 'grid min-w-0 content-start gap-2', 'data-slot': 'calendario-tableta-proximos' },
  template: `
    <h2 class="text-base font-bold">{{ fachada.i18n.t('calendar.tablet.next7.title') }}</h2>
    <ul class="grid gap-1" data-slot="proximos-siete-dias">
      @for (dia of dias(); track dia.iso) {
        <li>
          <button
            type="button"
            data-slot="proximo-dia"
            class="grid min-h-11 w-full grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg px-2 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            [class.bg-accent]="dia.iso === fachada.store.selectedCalendarDate()"
            [attr.aria-label]="etiqueta(dia)"
            (click)="fachada.elegirDia(dia.iso)"
          >
            <span class="text-sm font-semibold first-letter:uppercase" aria-hidden="true">{{ nombre(dia.iso) }}</span>
            <span class="truncate text-xs font-medium text-warning" aria-hidden="true">{{
              dia.marcas.join(' · ')
            }}</span>
            <span class="flex gap-2 text-[13px] font-semibold tabular-nums" aria-hidden="true">
              @if (dia.ingresos) {
                <span class="text-success">+{{ cifra(dia.ingresos) }}</span>
              }
              @if (dia.gastos) {
                <span class="text-destructive">−{{ cifra(dia.gastos) }}</span>
              }
              @if (!dia.ingresos && !dia.gastos) {
                <span class="text-muted-foreground">—</span>
              }
            </span>
          </button>
        </li>
      }
    </ul>
  `,
})
export class CalendarioTabletaProximosComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly dias = computed(() =>
    proximosDias(this.fachada.store.hoy(), 7, (iso) => {
      const resumen = resumenDelDia(this.fachada.store.dayMoves(iso));
      return {
        ingresos: resumen.ingresos,
        gastos: resumen.gastos,
        marcas: this.fachada.tarjetasDelDia(iso).map((marca) => this.fachada.etiquetaDeTarjeta(marca)),
      };
    }),
  );

  protected nombre(iso: string): string {
    return new Intl.DateTimeFormat(this.fachada.store.preferences().locale, {
      weekday: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${iso}T00:00:00Z`));
  }

  protected cifra(valor: number): string {
    return cifraDeCelda(valor);
  }

  protected etiqueta(dia: { iso: string; ingresos: number; gastos: number; marcas: readonly string[] }): string {
    const importes = [
      dia.ingresos ? `+${cifraDeCelda(dia.ingresos)}` : '',
      dia.gastos ? `−${cifraDeCelda(dia.gastos)}` : '',
    ].filter(Boolean);
    return [this.nombre(dia.iso), dia.marcas.join(' · '), importes.length ? importes.join(' ') : '—']
      .filter(Boolean)
      .join(' ');
  }
}
