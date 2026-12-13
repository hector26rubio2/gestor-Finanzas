import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../calendar-fachada';
import { cifraDeCelda, etiquetaDeCelda, resumenDelDia, sinSemanasAjenas } from './calendario-tableta-logica';

@Component({
  selector: 'app-calendario-tableta-mes',
  imports: [HlmButton, ZonaDeCargaComponent],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'calendario-tableta-mes' },
  template: `
    <div class="grid grid-cols-[repeat(7,minmax(0,1fr))] py-2" aria-hidden="true">
      @for (dia of fachada.week(); track dia) {
        <b class="text-center text-sm font-semibold text-muted-foreground">{{ dia }}</b>
      }
    </div>
    <fin-zona-de-carga class="flex min-h-0 flex-1 flex-col" [cargando]="fachada.cargandoRango()" [hayDatos]="true">
      <div
        class="grid min-h-0 flex-1 grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5"
        [style.grid-template-rows]="filas()"
        data-slot="rejilla-del-mes"
      >
        @for (dia of dias(); track dia.iso) {
          @let resumen = resumenDe(dia.iso);
          @let marcas = fachada.tarjetasDelDia(dia.iso);
          <button
            hlmBtn
            variant="ghost"
            type="button"
            data-tour="calendario-dia"
            data-slot="calendar-day"
            class="flex h-auto min-h-[6.5rem] min-w-0 flex-col items-stretch justify-start gap-0.5 overflow-hidden rounded-xl bg-muted/40 p-1.5 text-start font-normal whitespace-normal text-foreground hover:bg-accent/60"
            [class.bg-accent]="dia.iso === fachada.store.selectedCalendarDate()"
            [class.ring-2]="dia.iso === fachada.store.selectedCalendarDate()"
            [class.ring-primary]="dia.iso === fachada.store.selectedCalendarDate()"
            [class.bg-muted/20]="!dia.current"
            [attr.aria-pressed]="dia.iso === fachada.store.selectedCalendarDate()"
            [attr.aria-label]="etiqueta(dia, resumen)"
            (click)="fachada.elegirDia(dia.iso)"
          >
            <b
              class="grid size-8 shrink-0 place-items-center rounded-full text-base font-semibold"
              [class]="fachada.numeroDelDia(dia) || (dia.current ? '' : 'text-muted-foreground')"
              aria-hidden="true"
              >{{ dia.day }}</b
            >
            @if (resumen.ingresos) {
              <span
                data-slot="importe-ingresos"
                class="truncate text-[13px] font-semibold text-success tabular-nums"
                aria-hidden="true"
                [attr.title]="fachada.store.money(resumen.ingresos)"
                >+{{ cifra(resumen.ingresos) }}</span
              >
            }
            @if (resumen.gastos) {
              <span
                data-slot="importe-gastos"
                class="truncate text-[13px] font-semibold text-destructive tabular-nums"
                aria-hidden="true"
                [attr.title]="fachada.store.money(resumen.gastos)"
                >−{{ cifra(resumen.gastos) }}</span
              >
            }
            @for (marca of marcas.slice(0, 1); track marca.tarjetaId + marca.tipo) {
              <span
                data-slot="calendar-card-mark"
                class="truncate text-xs font-medium text-warning"
                aria-hidden="true"
                [attr.title]="fachada.etiquetaDeTarjeta(marca)"
                >{{ fachada.etiquetaDeTarjeta(marca) }}</span
              >
            }
          </button>
        }
      </div>
    </fin-zona-de-carga>
  `,
})
export class CalendarioTabletaMesComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly dias = computed(() => sinSemanasAjenas(this.fachada.visibleCalendarDays()));
  protected readonly filas = computed(() => `repeat(${Math.ceil(this.dias().length / 7)}, minmax(6.5rem, 1fr))`);

  protected cifra(valor: number): string {
    return cifraDeCelda(valor);
  }

  protected etiqueta(
    dia: { iso: string; day: number; label: string },
    resumen: ReturnType<typeof resumenDelDia>,
  ): string {
    const marca = this.fachada.tarjetasDelDia(dia.iso)[0];
    return etiquetaDeCelda({
      dia: dia.day,
      ingresos: resumen.ingresos,
      gastos: resumen.gastos,
      marca: marca ? this.fachada.etiquetaDeTarjeta(marca) : '',
      descripcion: this.fachada.i18n.t('calendar.day.ariaLabel', { label: dia.label, count: resumen.cantidad }),
    });
  }

  protected resumenDe(iso: string) {
    return resumenDelDia(this.fachada.store.dayMoves(iso));
  }
}
