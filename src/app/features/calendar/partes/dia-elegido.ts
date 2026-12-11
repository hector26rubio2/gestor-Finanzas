import { Component, inject, input } from '@angular/core';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';
import { FilaMovimientoComponent } from '@ui/fila-movimiento';
import { CalendarFachada } from '../calendar-fachada';

@Component({
  selector: 'app-dia-elegido',
  imports: [EmptyStateComponent, FilaMovimientoComponent],
  host: { class: 'block min-w-0', 'data-slot': 'dia-elegido' },
  template: `
    <p class="mb-2 text-xs text-muted-foreground first-letter:uppercase">{{ fachada.tituloDelDiaElegido() }}</p>
    @if (!fachada.movimientosDelDiaElegido().length) {
      @if (estadoVacio()) {
        <fin-empty
          class="[&>div]:min-h-0 [&>div]:p-2"
          icon="calendar"
          [title]="fachada.i18n.t('calendar.panel.empty')"
          detail=""
        />
      } @else {
        <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.panel.empty') }}</p>
      }
    } @else {
      <ul class="divide-y divide-border" data-slot="movimientos-del-dia">
        @for (m of fachada.movimientosDelDiaElegido().slice(0, limite()); track m.id) {
          <li>
            <button
              type="button"
              class="block min-h-11 w-full rounded-lg text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              (click)="fachada.abrirMovimiento(fachada.store.selectedCalendarDate(), m.id)"
            >
              <fin-fila-movimiento
                [descripcion]="m.description"
                [categoria]="m.category"
                [icono]="fachada.iconoDe(m.category)"
                [color]="fachada.colorDe(m.category)"
                [importe]="fachada.store.money(m.amount < 0 ? -m.amount : m.amount)"
                [tipo]="m.amount < 0 ? 'gasto' : m.amount > 0 ? 'ingreso' : 'neutro'"
              />
            </button>
          </li>
        }
      </ul>
      @if (fachada.movimientosDelDiaElegido().length > limite()) {
        <button
          type="button"
          data-slot="ver-todos-del-dia"
          class="min-h-11 w-full rounded-lg text-start text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          (click)="fachada.store.inspect('day', fachada.store.selectedCalendarDate())"
        >
          {{ fachada.i18n.t('calendar.day.more', { count: fachada.movimientosDelDiaElegido().length - limite() }) }}
        </button>
      }
    }
  `,
})
export class DiaElegidoComponent {
  protected readonly fachada = inject(CalendarFachada);
  readonly limite = input(1000);
  readonly estadoVacio = input(false);
}
