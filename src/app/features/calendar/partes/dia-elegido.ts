import { Component, inject, input } from '@angular/core';
import { type Movement, montoConSigno } from '@core/state';
import { MovimientosCompactosComponent } from '@shared/movements';
import { FilaMovimientoComponent } from '@ui/fila-movimiento';
import { IconComponent } from '@ui/icon/icon';
import { CalendarFachada } from '../calendar-fachada';

@Component({
  selector: 'app-dia-elegido',
  imports: [FilaMovimientoComponent, IconComponent, MovimientosCompactosComponent],
  host: { class: 'block min-w-0', 'data-slot': 'dia-elegido' },
  template: `
    <p class="mb-2 text-xs text-muted-foreground first-letter:uppercase">{{ fachada.tituloDelDiaElegido() }}</p>
    @if (!fachada.movimientosDelDiaElegido().length) {
      @if (compacto()) {
        <p class="flex min-h-11 items-center gap-2 text-sm text-muted-foreground" data-slot="dia-sin-movimientos">
          <fin-icon name="calendar" class="shrink-0 [--icon-size:16px]" />{{ fachada.i18n.t('calendar.panel.empty') }}
        </p>
      } @else {
        <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.panel.empty') }}</p>
      }
    } @else {
      @if (compacto()) {
        <fin-movimientos-compactos
          data-slot="movimientos-del-dia"
          [movimientos]="fachada.movimientosDelDiaElegido()"
          [maximo]="limite()"
          [sinEncabezados]="true"
          (abrir)="fachada.abrirMovimiento(fachada.store.selectedCalendarDate(), $event)"
        />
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
                  [importe]="fachada.store.money(abs(m.amount))"
                  [tipo]="monto(m).tono"
                />
              </button>
            </li>
          }
        </ul>
      }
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
  protected abs(valor: number): number {
    return Math.abs(valor);
  }
  protected monto(movimiento: Movement) {
    return montoConSigno(movimiento, (valor) => this.fachada.store.money(valor), 'flujo');
  }
  readonly limite = input(1000);
  readonly compacto = input(false);
}
