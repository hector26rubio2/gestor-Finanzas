import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../../calendar.fachada';
import { cifraDeCelda, resumenDelDia, sinSemanasAjenas } from '../../../dominio/calendario-tableta-logica';

@Component({
  selector: 'app-calendario-tableta-mes',
  imports: [HlmTooltip, HlmButton, ZonaDeCargaComponent],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'calendario-tableta-mes' },
  template: `
    <div class="grid grid-cols-[repeat(7,minmax(0,1fr))] py-2" aria-hidden="true">
      @for (dia of fachada.week(); track dia) {
        <b class="text-center text-sm font-semibold text-foreground">{{ dia }}</b>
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
            class="flex h-auto min-h-[5rem] min-w-0 flex-col items-stretch justify-start gap-0 overflow-hidden rounded-xl bg-muted/40 p-1 text-start font-normal whitespace-normal text-foreground hover:bg-accent/60 hover:text-foreground"
            [class.bg-accent]="dia.iso === fachada.fechaElegida()"
            [class.ring-2]="dia.iso === fachada.fechaElegida()"
            [class.ring-primary]="dia.iso === fachada.fechaElegida()"
            [class.bg-muted/20]="!dia.current"
            [attr.aria-pressed]="dia.iso === fachada.fechaElegida()"
            (click)="fachada.elegirDia(dia.iso)"
          >
            <b
              class="grid size-6 shrink-0 place-items-center rounded-full text-base font-semibold"
              [class]="fachada.numeroDelDia(dia)"
              >{{ dia.day }}</b
            >
            @if (resumen.ingresos) {
              <span
                data-slot="importe-ingresos"
                class="truncate text-[13px] leading-4 font-semibold text-[color:color-mix(in_oklab,var(--success)_40%,var(--text))] tabular-nums"
                [hlmTooltip]="fachada.dinero(resumen.ingresos)"
                >+{{ cifra(resumen.ingresos) }}</span
              >
            }
            @if (resumen.gastos) {
              <span
                data-slot="importe-gastos"
                class="truncate text-[13px] leading-4 font-semibold text-[color:color-mix(in_oklab,var(--danger)_40%,var(--text))] tabular-nums"
                [hlmTooltip]="fachada.dinero(resumen.gastos)"
                >−{{ cifra(resumen.gastos) }}</span
              >
            }
            @if (marcas.length) {
              <span class="flex items-center gap-1" data-slot="calendar-card-mark" aria-hidden="true">
                @for (marca of marcas.slice(0, 3); track marca.tarjetaId + marca.tipo) {
                  <span
                    class="size-2.5 rounded-full"
                    [class]="marca.tipo === 'corte' ? 'bg-warning' : 'bg-primary'"
                    [hlmTooltip]="fachada.etiquetaDeTarjeta(marca)"
                  ></span>
                }
              </span>
            }
            <span class="sr-only">{{ descripcion(dia, resumen) }}</span>
          </button>
        }
      </div>
    </fin-zona-de-carga>
  `,
})
export class CalendarioTabletaMesComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly dias = computed(() => sinSemanasAjenas(this.fachada.visibleCalendarDays()));
  protected readonly filas = computed(() => `repeat(${Math.ceil(this.dias().length / 7)}, minmax(5rem, 1fr))`);

  protected cifra(valor: number): string {
    return cifraDeCelda(valor);
  }

  protected descripcion(dia: { label: string; iso: string }, resumen: ReturnType<typeof resumenDelDia>): string {
    const base = this.fachada.i18n.t('calendar.day.ariaLabel', { label: dia.label, count: resumen.cantidad });
    const marcas = this.fachada.tarjetasDelDia(dia.iso).map((marca) => this.fachada.etiquetaDeTarjeta(marca));
    return [base, ...marcas].join('. ');
  }

  protected resumenDe(iso: string) {
    return resumenDelDia(this.fachada.movimientosDe(iso));
  }
}
