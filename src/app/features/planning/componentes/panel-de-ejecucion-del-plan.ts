import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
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
  imports: [HlmButton, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <section
      class="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground"
      aria-label="Ejecución del plan"
      [attr.aria-busy]="cargando() || ocupada()"
    >
      <header role="presentation" class="flex items-center justify-between gap-3">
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
      } @else if (compacto()) {
        <ul class="grid min-w-0 gap-2" data-slot="ejecucion-plan-compacta" aria-label="Ejecución del plan">
          @for (fila of filas(); track fila.clave) {
            <li class="grid min-w-0 gap-2 rounded-lg border border-border p-3" data-slot="ejecucion-plan-fila">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <h3 class="min-w-0 flex-1 break-words text-sm font-semibold">{{ fila.nombre }}</h3>
                <span class="rounded-full border px-2 py-0.5 text-xs font-medium" [class]="claseEstado(fila.estado)">{{
                  etiquetaEstado(fila.estado)
                }}</span>
              </div>
              @if (fila.soloReserva) {
                <p class="text-xs text-muted-foreground">Reserva</p>
              }
              <dl class="grid gap-1 text-sm">
                <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2">
                  <dt class="text-muted-foreground">Mes</dt>
                  <dd class="break-words text-end">{{ fila.mes }}</dd>
                </div>
                <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2">
                  <dt class="text-muted-foreground">Previsto</dt>
                  <dd class="break-words text-end font-medium tabular-nums">{{ fila.previsto }}</dd>
                </div>
                <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2">
                  <dt class="text-muted-foreground">Real</dt>
                  <dd class="break-words text-end tabular-nums">
                    {{ fila.real ?? '-' }}
                    @if (fila.fechaReal) {
                      <span class="block text-xs text-muted-foreground">{{ fila.fechaReal }}</span>
                    }
                  </dd>
                </div>
              </dl>
              <ng-container [ngTemplateOutlet]="acciones" [ngTemplateOutletContext]="{ $implicit: fila }" />
            </li>
          }
        </ul>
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
                    <ng-container [ngTemplateOutlet]="acciones" [ngTemplateOutletContext]="{ $implicit: fila }" />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
    <ng-template #acciones let-fila>
      <div class="flex flex-wrap items-center gap-2" [class.justify-end]="!compacto()">
        @if (fila.movimientoId) {
          <button
            hlmBtn
            variant="outline"
            size="sm"
            [class.min-h-11]="compacto()"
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
            [class.min-h-11]="compacto()"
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
            [class.min-h-11]="compacto()"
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
            [class.min-h-11]="compacto()"
            type="button"
            [disabled]="ocupada()"
            [attr.aria-label]="'Confirmar reserva de ' + fila.nombre + ', ' + fila.mes"
            (click)="confirmarReserva.emit(fila.clave)"
          >
            Confirmar reserva
          </button>
        }
      </div>
    </ng-template>
  `,
})
export class FinEjecucionDelPlanComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  protected readonly compacto = signal(false);

  constructor() {
    afterNextRender(() => {
      const medir = (ancho: number) => {
        if (ancho > 0) this.compacto.set(ancho < 704);
      };
      medir(this.host.clientWidth);
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(([entrada]) => medir(entrada.contentRect.width));
      observador.observe(this.host);
      this.destroyRef.onDestroy(() => observador.disconnect());
    });
  }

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
