import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { CompromisosListaComponent, type CompromisoPresentado } from '@shared/compromisos';
import { IconComponent } from '@ui/icon/icon';
import { OverlayComponent } from '@ui/overlay';
import { MovementsFachada } from '../../movements.fachada';
import { SeguimientoDeEjecucionComponent } from '@features/planning/componentes/seguimiento-de-ejecucion';
import type { ObjetivoDeEjecucion } from '@features/planning/componentes/ejecucion-del-plan.api';
import { HlmButton } from '@spartan-ng/helm/button';
import { ConfirmarRecurrenteComponent } from '@features/calendar/componentes/obligaciones-de-calendario/confirmar-recurrente';

@Component({
  selector: 'app-movimientos-compromisos',
  imports: [
    CompromisosListaComponent,
    IconComponent,
    OverlayComponent,
    HlmButton,
    ConfirmarRecurrenteComponent,
    SeguimientoDeEjecucionComponent,
  ],
  host: {
    class: 'block min-w-0',
    '[attr.aria-busy]': 'f.consultandoCompromisos()',
  },
  template: `
    @if (!f.compromisosPendientes().length && f.consultandoCompromisos()) {
      <div class="h-11 rounded-xl bg-muted" aria-busy="true"></div>
    } @else if (f.compromisosPendientes().length) {
      <section class="grid min-w-0 gap-2" data-slot="movimientos-compromisos">
        <h2 class="m-0">
          <button
            type="button"
            data-slot="compromisos-alternar"
            class="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            [class]="f.dispositivo() === 'movil' ? 'bg-card shadow-card' : 'bg-muted'"
            [attr.aria-expanded]="abierto()"
            (click)="abierto.set(!abierto())"
          >
            <fin-icon name="clock" class="shrink-0 text-warning [--icon-size:18px]" aria-hidden="true" />
            <span class="min-w-0 flex-1"
              >{{ f.i18n.t('compromisos.movimientos.titulo') }} ({{ f.compromisosPendientes().length }})</span
            >
            <fin-icon [name]="abierto() ? 'chevronUp' : 'chevronDown'" class="[--icon-size:16px]" aria-hidden="true" />
          </button>
        </h2>
        @if (abierto()) {
          <fin-compromisos-lista
            [variante]="enFila() ? 'chips' : 'lista'"
            [conCarrusel]="enFila()"
            [items]="f.compromisosPendientes()"
            [etiqueta]="f.i18n.t('compromisos.movimientos.titulo')"
            (abrir)="abrir($event)"
          />
        }
      </section>
    }
    @if (f.falloPendientesDelPlan()) {
      <div
        role="alert"
        class="flex flex-wrap items-center gap-2 text-sm text-destructive"
        data-slot="error-pendientes-plan"
      >
        <span>{{ f.i18n.t('compromisos.plan.titulo') }}: {{ f.i18n.t('table.error.title') }}</span>
        <button hlmBtn variant="outline" class="min-h-11" type="button" (click)="f.recargarPendientesDelPlan()">
          {{ f.i18n.t('table.error.retry') }}
        </button>
      </div>
    }
    @if (objetivo(); as tipo) {
      <fin-overlay
        mode="inspector"
        [title]="f.i18n.t('compromisos.plan.titulo')"
        [inspectorTabletaCompacto]="true"
        (closed)="cerrarPlan()"
      >
        @defer (on immediate) {
          <fin-seguimiento-de-ejecucion [tipo]="tipo" [activo]="true" [pendienteId]="pendienteId()" />
        }
      </fin-overlay>
    }
    @if (recurrente(); as item) {
      <fin-overlay
        mode="inspector"
        [title]="item.titulo"
        [inspectorTabletaCompacto]="true"
        (closed)="cerrarRecurrente()"
      >
        <dl data-slot="pendiente-recurrente-detalle" class="grid min-w-0 gap-4">
          <div>
            <dt class="text-sm text-muted-foreground">{{ f.i18n.t('dashboard.detail.date') }}</dt>
            <dd class="text-base font-medium">{{ item.fecha }}</dd>
          </div>
          <div>
            <dt class="text-sm text-muted-foreground">{{ f.i18n.t('workspace.inspector.facts.status') }}</dt>
            <dd class="text-base font-medium">{{ item.estado }}</dd>
          </div>
          @if (item.monto; as monto) {
            <div>
              <dt class="text-sm text-muted-foreground">{{ f.i18n.t('movements.column.amount') }}</dt>
              <dd class="text-lg font-semibold tabular-nums">{{ monto }}</dd>
            </div>
          }
        </dl>
        @if (f.ocurrenciaPendiente(item.compromiso); as ocurrencia) {
          <p class="mt-4 text-sm font-medium" data-slot="ocurrencia-a-confirmar">
            {{ f.fechaLarga(ocurrencia.occurrence) }} · {{ f.importeDeOcurrencia(ocurrencia) }}
          </p>
          @if (!f.esConfirmable(ocurrencia.occurrence)) {
            <p class="mt-4 text-sm text-muted-foreground" data-slot="confirmable-desde">
              {{ f.i18n.t('calendar.agenda.confirmableFrom', { date: f.fechaLarga(ocurrencia.occurrence) }) }}
            </p>
          } @else if (confirmando()) {
            <fin-confirmar-recurrente
              class="mt-4"
              [item]="ocurrencia"
              [materializar]="materializar"
              (cerrar)="confirmando.set(false)"
            />
          } @else {
            <button hlmBtn class="mt-4 min-h-11 w-full" type="button" (click)="confirmando.set(true)">
              {{ f.i18n.t('calendar.agenda.materializeConfirm') }}
            </button>
          }
        }
      </fin-overlay>
    }
  `,
})
export class MovimientosCompromisosComponent {
  protected readonly f = inject(MovementsFachada);
  protected readonly recurrente = signal<CompromisoPresentado | null>(null);
  protected readonly objetivo = signal<ObjetivoDeEjecucion | null>(null);
  protected readonly pendienteId = signal<string | null>(null);
  protected cerrarPlan(): void {
    this.objetivo.set(null);
    this.pendienteId.set(null);
  }
  protected readonly confirmando = signal(false);
  protected readonly materializar = async (
    item: Parameters<MovementsFachada['confirmarRecurrente']>[0],
    fecha?: string,
  ) => {
    const hecho = await this.f.confirmarRecurrente(item, fecha);
    if (hecho) this.cerrarRecurrente();
    return hecho;
  };
  protected cerrarRecurrente(): void {
    this.confirmando.set(false);
    this.recurrente.set(null);
  }
  protected abrir(item: CompromisoPresentado): void {
    this.confirmando.set(false);
    if (item.compromiso.tipo === 'recurrente') this.recurrente.set(item);
    else if (item.compromiso.tipo === 'accion-de-plan') {
      this.pendienteId.set(item.compromiso.origenId);
      this.objetivo.set(this.f.objetivoDelPendiente(item.compromiso));
    } else this.f.abrirCompromiso(item.compromiso);
  }
  protected readonly abierto = linkedSignal(() => this.f.dispositivo() === 'ultra');
  protected readonly enFila = computed(() => ['tableta', 'escritorio'].includes(this.f.dispositivo()));
}
