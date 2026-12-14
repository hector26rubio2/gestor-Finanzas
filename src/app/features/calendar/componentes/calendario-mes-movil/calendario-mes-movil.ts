import { Component, computed, inject } from '@angular/core';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../calendar.fachada';
import { gestoDeMes } from '../../dominio/gesto-de-mes';
import { semanasConDiasDelMes } from '../../dominio/semanas-del-mes';

const PAUSA_TRAS_GESTO_MS = 400;

@Component({
  selector: 'app-calendario-mes-movil',
  imports: [ZonaDeCargaComponent],
  host: { class: 'block min-w-0', 'data-slot': 'calendario-mes-movil' },
  template: `
    <fin-zona-de-carga [cargando]="fachada.cargandoRango()" [hayDatos]="true">
      <div
        role="grid"
        data-slot="rejilla-del-mes"
        class="touch-pan-y select-none"
        [attr.aria-label]="fachada.calendarTitle()"
        (pointerdown)="empezarGesto($event)"
        (pointerup)="terminarGesto($event)"
        (pointercancel)="inicio = null"
      >
        <div role="row" class="grid grid-cols-[repeat(7,minmax(0,1fr))] py-1">
          @for (d of fachada.week(); track d) {
            <b role="columnheader" class="text-center text-xs font-semibold text-muted-foreground">{{ d }}</b>
          }
        </div>
        @for (semana of semanas(); track semana[0].iso) {
          <div role="row" class="grid grid-cols-[repeat(7,minmax(0,1fr))]">
            @for (day of semana; track day.iso) {
              <div role="gridcell" class="contents">
                <button
                  type="button"
                  data-tour="calendario-dia"
                  data-slot="calendar-day"
                  class="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  [class]="day.current ? '' : 'text-muted-foreground'"
                  [attr.data-current]="day.current"
                  [attr.aria-pressed]="day.iso === fachada.fechaElegida()"
                  [attr.aria-label]="fachada.etiquetaDelDia(day)"
                  (click)="elegir(day.iso)"
                >
                  <b
                    class="grid size-8 shrink-0 place-items-center rounded-full text-sm font-medium"
                    [class]="fachada.numeroDelDia(day)"
                    aria-hidden="true"
                    >{{ day.day }}</b
                  >
                  <span aria-hidden="true" data-slot="puntos-del-dia" class="flex h-1.5 gap-0.5">
                    @if (day.current) {
                      @for (punto of fachada.puntosMovilesDe(day.iso); track punto) {
                        <i
                          class="size-1.5 rounded-full"
                          [attr.data-punto]="punto"
                          [class]="fachada.clasePuntoMovil(punto)"
                        ></i>
                      }
                    }
                  </span>
                </button>
              </div>
            }
          </div>
        }
      </div>
    </fin-zona-de-carga>
    <ul
      class="m-0 flex list-none items-center justify-center gap-4 p-0 pt-2 text-xs text-muted-foreground"
      data-slot="leyenda-del-calendario"
    >
      <li class="flex items-center gap-1.5">
        <i class="size-2 rounded-full bg-primary" aria-hidden="true"></i
        >{{ fachada.i18n.t('calendar.legend.movements') }}
      </li>
      <li class="flex items-center gap-1.5">
        <i class="size-2 rounded-full border-[1.5px] border-warning" aria-hidden="true"></i
        >{{ fachada.i18n.t('calendar.legend.dues') }}
      </li>
    </ul>
  `,
})
export class CalendarioMesMovilComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly semanas = computed(() => semanasConDiasDelMes(this.fachada.calendarDays()));
  protected inicio: { x: number; y: number } | null = null;
  private ultimoCambioDeMes = 0;

  protected empezarGesto(evento: PointerEvent): void {
    this.inicio = { x: evento.clientX, y: evento.clientY };
  }
  protected terminarGesto(evento: PointerEvent): void {
    const inicio = this.inicio;
    this.inicio = null;
    if (!inicio) return;
    const direccion = gestoDeMes(evento.clientX - inicio.x, evento.clientY - inicio.y);
    if (direccion === 0) return;
    this.ultimoCambioDeMes = performance.now();
    this.fachada.shiftCalendar(direccion);
  }
  protected elegir(iso: string): void {
    if (performance.now() - this.ultimoCambioDeMes < PAUSA_TRAS_GESTO_MS) return;
    this.fachada.elegirDia(iso);
  }
}
