import { Component, computed, inject, input, signal } from '@angular/core';
import { CompromisosListaComponent } from '@shared/compromisos';
import { HlmButton } from '@spartan-ng/helm/button';
import { MovimientosCompactosComponent } from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { FilaMovimientoComponent } from '@ui/fila-movimiento';
import { IconComponent } from '@ui/icon/icon';
import { VistaPreviaPagosComponent } from '../vista-previa-pagos/vista-previa-pagos';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-dia-elegido',
  imports: [
    VistaPreviaPagosComponent,
    CompromisosListaComponent,
    FilaMovimientoComponent,
    ChipEstadoComponent,
    HlmButton,
    IconComponent,
    MovimientosCompactosComponent,
  ],
  host: {
    class:
      'block min-w-0 [&_.line-clamp-1]:line-clamp-none [&_.truncate]:overflow-visible [&_.truncate]:wrap-anywhere [&_.truncate]:whitespace-normal',
    'data-slot': 'dia-elegido',
  },
  template: `
    <header class="mb-3 flex items-center justify-between gap-2">
      <h2 class="text-base font-bold first-letter:uppercase">{{ fachada.diaConNombre(fachada.fechaElegida()) }}</h2>
      @if (fachada.fechaElegida() === fachada.hoy()) {
        <fin-chip-estado tono="info">{{ fachada.i18n.t('day.today') }}</fin-chip-estado>
      }
    </header>
    @if (cifras().length) {
      <dl class="mb-3 flex flex-wrap gap-x-6 gap-y-2" data-slot="resumen-del-dia">
        @for (cifra of cifras(); track cifra.etiqueta) {
          <div class="min-w-0">
            <dt class="text-xs text-muted-foreground">{{ cifra.etiqueta }}</dt>
            <dd class="text-base font-bold tabular-nums" [class]="cifra.clase">{{ cifra.valor }}</dd>
          </div>
        }
      </dl>
    }
    <app-vista-previa-pagos />
    @if (fachada.compromisosDelDiaElegido().length) {
      <section class="mb-3 grid gap-1" data-slot="compromisos-del-dia">
        <h3 class="m-0 text-sm font-semibold">{{ fachada.i18n.t('compromisos.dia.titulo') }}</h3>
        <fin-compromisos-lista
          [items]="fachada.compromisosDelDiaElegido()"
          [mostrarFecha]="false"
          [etiqueta]="fachada.i18n.t('compromisos.dia.titulo')"
          (abrir)="fachada.inspeccionarCompromiso($event.compromiso)"
        />
      </section>
    }
    @if (!fachada.movimientosDelDiaElegido().length) {
      @if (!fachada.compromisosDelDiaElegido().length) {
        @if (compacto()) {
          <p class="flex min-h-11 items-center gap-2 text-sm text-muted-foreground" data-slot="dia-sin-movimientos">
            <fin-icon name="calendar" class="shrink-0 [--icon-size:16px]" />{{ fachada.i18n.t('calendar.panel.empty') }}
          </p>
        } @else {
          <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.panel.empty') }}</p>
        }
      }
    } @else {
      @if (compacto()) {
        <fin-movimientos-compactos
          data-slot="movimientos-del-dia"
          [movimientos]="fachada.movimientosDelDiaElegido()"
          [maximo]="cantidadVisible()"
          [sinEncabezados]="true"
          (abrir)="fachada.abrirMovimiento(fachada.fechaElegida(), $event)"
        />
      } @else {
        <ul class="divide-y divide-border" data-slot="movimientos-del-dia">
          @for (m of fachada.movimientosDelDiaElegido().slice(0, cantidadVisible()); track m.id) {
            <li>
              <button
                type="button"
                class="block min-h-11 w-full rounded-lg text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                (click)="fachada.abrirMovimiento(fachada.fechaElegida(), m.id)"
              >
                <fin-fila-movimiento
                  [descripcion]="m.description"
                  [categoria]="m.category"
                  [icono]="fachada.iconoDe(m.category)"
                  [color]="fachada.colorDe(m.category)"
                  [importe]="fachada.dinero(abs(m.amount))"
                  [tipo]="fachada.montoDelDia(m).tono"
                />
              </button>
            </li>
          }
        </ul>
      }
      @if (fachada.movimientosDelDiaElegido().length > cantidadVisible()) {
        <button
          type="button"
          data-slot="ver-todos-del-dia"
          class="min-h-11 w-full rounded-lg text-start text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          (click)="fechaAmpliada.set(fachada.fechaElegida())"
        >
          {{
            fachada.i18n.t('calendar.day.more', {
              count: fachada.movimientosDelDiaElegido().length - cantidadVisible(),
            })
          }}
        </button>
      }
    }
    @if (fachada.saldoDelDiaElegido() !== null) {
      <p class="mt-3 flex items-baseline justify-between gap-3 text-sm" data-slot="saldo-del-dia">
        <span class="text-muted-foreground">{{ fachada.i18n.t('calendar.balance.title') }}</span>
        <b class="tabular-nums" [class.text-destructive]="(fachada.saldoDelDiaElegido() ?? 0) < 0">{{
          fachada.dinero(fachada.saldoDelDiaElegido() ?? 0)
        }}</b>
      </p>
    }
    @if (fachada.calendarView() !== 'day') {
      <button
        hlmBtn
        variant="ghost"
        type="button"
        class="mt-2 min-h-11 w-full gap-2 rounded-xl text-primary"
        data-slot="ver-el-dia"
        (click)="fachada.verElDiaElegido()"
      >
        <fin-icon name="calendar" />{{ fachada.i18n.t('calendar.day.open') }}
      </button>
    }
  `,
})
export class DiaElegidoComponent {
  protected readonly fachada = inject(CalendarFachada);
  readonly limite = input(1000);
  protected readonly fechaAmpliada = signal<string | null>(null);
  protected readonly cantidadVisible = computed(() =>
    this.fechaAmpliada() === this.fachada.fechaElegida()
      ? this.fachada.movimientosDelDiaElegido().length
      : this.limite(),
  );
  readonly compacto = input(false);
  protected readonly cifras = computed(() => {
    const { ingresos, gastos, cantidad } = this.fachada.resumenDelDiaElegido();
    return [
      {
        etiqueta: this.fachada.i18n.t('movements.kpi.summary.income'),
        numero: ingresos,
        ...this.fachada.importeConSigno(ingresos),
      },
      {
        etiqueta: this.fachada.i18n.t('movements.kpi.summary.expense'),
        numero: gastos,
        ...this.fachada.importeConSigno(-gastos),
      },
      {
        etiqueta: this.fachada.i18n.t('calendar.legend.movements'),
        numero: cantidad,
        valor: String(cantidad),
        clase: '',
      },
    ].filter((cifra) => cifra.numero);
  });

  protected abs(valor: number): number {
    return Math.abs(valor);
  }
}
