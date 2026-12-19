import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';

export type EstadoEjecucion = 'pendiente' | 'vencida' | 'cumplida' | 'cancelada';

export interface FilaEjecucion {
  readonly clave: string;
  readonly nombre: string;
  readonly mes: string;
  readonly estado: EstadoEjecucion;
  readonly previsto: string;
  readonly real?: string;
  readonly fechaReal?: string;
  readonly movimientoId?: string;
  readonly soloReserva?: boolean;
}

const ETIQUETAS_ESTADO: Readonly<Record<EstadoEjecucion, string>> = {
  pendiente: 'Pendiente',
  vencida: 'Vencida',
  cumplida: 'Cumplida',
  cancelada: 'Cancelada',
};

const CLASES_ESTADO: Readonly<Record<EstadoEjecucion, string>> = {
  pendiente: 'border-border bg-muted text-foreground',
  vencida: 'border-destructive/40 bg-destructive/10 text-destructive',
  cumplida: 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400',
  cancelada: 'border-border bg-transparent text-muted-foreground line-through',
};

@Component({
  selector: 'fin-ejecucion-del-plan',
  standalone: true,
  imports: [HlmButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground"
      aria-label="Ejecución del plan"
      [attr.aria-busy]="cargando() || ocupada()"
    >
      <header class="flex items-center justify-between gap-3">
        <h2 class="text-base font-semibold">Ejecución del plan</h2>
        @if (ocupada()) {
          <span class="text-xs text-muted-foreground" role="status">Procesando…</span>
        }
      </header>

      @if (cargando()) {
        <p class="py-6 text-center text-sm text-muted-foreground" role="status" aria-live="polite">
          Cargando ejecución del plan…
        </p>
      } @else if (error()) {
        <div
          class="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-3"
          role="alert"
        >
          <p class="text-sm text-destructive">{{ error() }}</p>
          <button hlmBtn variant="outline" size="sm" type="button" (click)="reintentar.emit()">Reintentar</button>
        </div>
      } @else if (filas().length === 0) {
        <p class="py-6 text-center text-sm text-muted-foreground">No hay compromisos para mostrar en este plan.</p>
      } @else {
        <div class="w-full overflow-x-auto">
          <table class="w-full min-w-[44rem] border-collapse text-sm">
            <caption class="sr-only">
              Ejecución del plan: estado, mes, monto previsto frente al real y acciones por compromiso
            </caption>
            <thead>
              <tr class="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" class="px-3 py-2 font-medium">Compromiso</th>
                <th scope="col" class="px-3 py-2 font-medium">Mes</th>
                <th scope="col" class="px-3 py-2 font-medium">Estado</th>
                <th scope="col" class="px-3 py-2 text-right font-medium">Previsto</th>
                <th scope="col" class="px-3 py-2 text-right font-medium">Real</th>
                <th scope="col" class="px-3 py-2 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (fila of filas(); track fila.clave) {
                <tr class="border-b border-border/60 align-middle last:border-b-0">
                  <th scope="row" class="px-3 py-2 text-left font-medium">
                    {{ fila.nombre }}
                    @if (fila.soloReserva) {
                      <span
                        class="ms-2 rounded border border-border px-1.5 py-0.5 text-xs font-normal text-muted-foreground"
                      >
                        Reserva
                      </span>
                    }
                  </th>
                  <td class="whitespace-nowrap px-3 py-2">{{ fila.mes }}</td>
                  <td class="px-3 py-2">
                    <span
                      class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium"
                      [class]="claseEstado(fila.estado)"
                    >
                      {{ etiquetaEstado(fila.estado) }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ fila.previsto }}</td>
                  <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    @if (fila.real) {
                      <span>{{ fila.real }}</span>
                      @if (fila.fechaReal) {
                        <span class="block text-xs text-muted-foreground">{{ fila.fechaReal }}</span>
                      }
                    } @else {
                      <span class="text-muted-foreground">—</span>
                    }
                  </td>
                  <td class="px-3 py-2">
                    <div class="flex flex-wrap items-center justify-end gap-2">
                      @if (fila.movimientoId) {
                        <button
                          hlmBtn
                          variant="outline"
                          size="sm"
                          type="button"
                          [disabled]="ocupada()"
                          [attr.aria-label]="'Ver movimiento de ' + fila.nombre + ', ' + fila.mes"
                          (click)="verMovimiento.emit(fila.movimientoId)"
                        >
                          Ver movimiento
                        </button>
                      }
                      @if (puedeRegistrarOVincular(fila)) {
                        <button
                          hlmBtn
                          size="sm"
                          type="button"
                          [disabled]="ocupada()"
                          [attr.aria-label]="'Registrar ' + fila.nombre + ', ' + fila.mes"
                          (click)="registrar.emit(fila.clave)"
                        >
                          Registrar
                        </button>
                        <button
                          hlmBtn
                          variant="outline"
                          size="sm"
                          type="button"
                          [disabled]="ocupada()"
                          [attr.aria-label]="'Vincular movimiento a ' + fila.nombre + ', ' + fila.mes"
                          (click)="vincular.emit(fila.clave)"
                        >
                          Vincular
                        </button>
                      }
                      @if (puedeConfirmarReserva(fila)) {
                        <button
                          hlmBtn
                          variant="outline"
                          size="sm"
                          type="button"
                          [disabled]="ocupada()"
                          [attr.aria-label]="'Confirmar reserva de ' + fila.nombre + ', ' + fila.mes"
                          (click)="confirmarReserva.emit(fila.clave)"
                        >
                          Confirmar reserva
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class FinEjecucionDelPlanComponent {
  readonly filas = input<readonly FilaEjecucion[]>([]);
  readonly cargando = input(false);
  readonly error = input('');
  readonly ocupada = input(false);
  readonly puedeConfirmar = input(false);

  readonly registrar = output<string>();
  readonly vincular = output<string>();
  readonly confirmarReserva = output<string>();
  readonly verMovimiento = output<string>();
  readonly reintentar = output<void>();

  etiquetaEstado(estado: EstadoEjecucion): string {
    return ETIQUETAS_ESTADO[estado];
  }

  claseEstado(estado: EstadoEjecucion): string {
    return CLASES_ESTADO[estado];
  }

  puedeRegistrarOVincular(fila: FilaEjecucion): boolean {
    const abierta = fila.estado === 'pendiente' || fila.estado === 'vencida';
    return this.puedeConfirmar() && abierta && !fila.movimientoId && !fila.soloReserva;
  }

  puedeConfirmarReserva(fila: FilaEjecucion): boolean {
    const abierta = fila.estado === 'pendiente' || fila.estado === 'vencida';
    return this.puedeConfirmar() && abierta && !!fila.soloReserva && !fila.movimientoId;
  }
}
