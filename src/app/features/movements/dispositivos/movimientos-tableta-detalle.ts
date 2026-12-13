import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/session';
import { MovementCommands } from '@core/state';
import { puedeReversar } from '@core/state/operacion/reverso';
import type { Movement } from '@core/state';
import { IconoDeMovimientoComponent, claseDeMovimiento, colorDeImporte, tipoDeMovimiento } from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { IconComponent } from '@ui/icon/icon';
import { MovimientosFachada } from '../movimientos-fachada';

@Component({
  selector: 'app-movimientos-tableta-detalle',
  imports: [HlmButton, ChipEstadoComponent, ConfirmDialogComponent, IconComponent, IconoDeMovimientoComponent],
  host: { class: 'flex min-h-0 flex-col', 'data-slot': 'tableta-detalle' },
  template: `
    @let m = movimiento();
    <header class="flex items-start gap-4">
      <fin-icono-de-movimiento
        [clase]="clase()"
        [cuadrado]="true"
        [grande]="true"
        [icono]="f.categoriaConocida(m.category) ? f.iconoDe(m.category) : null"
        [color]="f.colorDe(m.category)"
      />
      <div class="min-w-0 flex-1">
        <h2 class="line-clamp-2 text-lg font-semibold break-words" data-slot="concepto">{{ m.description }}</h2>
        <p
          class="mt-1 text-2xl leading-tight font-bold break-words tabular-nums min-[1180px]:text-3xl"
          data-slot="monto-del-movimiento"
          [class]="colorDelMonto()"
        >
          {{ signo() }}{{ f.importeDe(m) }}
        </p>
        @if (m.status === 'pending') {
          <fin-chip-estado class="mt-2" tono="aviso">{{ f.i18n.t('movements.column.status.pending') }}</fin-chip-estado>
        }
      </div>
      @if (conCierre()) {
        <button
          hlmBtn
          variant="ghost"
          size="icon"
          type="button"
          data-slot="cerrar-detalle"
          class="size-11 shrink-0 rounded-full"
          [attr.aria-label]="f.i18n.t('overlay.close')"
          (click)="cerrar.emit()"
        >
          <fin-icon name="close" />
        </button>
      }
    </header>
    <dl
      class="mt-6 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] items-baseline gap-x-5 gap-y-3.5"
      data-slot="datos-del-movimiento"
    >
      @for (dato of datos(); track dato[0]) {
        <dt class="text-sm text-muted-foreground">{{ dato[0] }}</dt>
        <dd class="m-0 min-w-0 text-base font-medium break-words">{{ dato[1] }}</dd>
      }
    </dl>
    <footer class="mt-8 grid grid-cols-3 gap-2" data-slot="acciones-del-detalle">
      @if (f.can(P.movimientos.editar)) {
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11 flex-col gap-1 rounded-xl py-2 h-auto"
          data-slot="editar"
          (click)="editar()"
        >
          <fin-icon name="edit" /><span class="text-sm">{{ f.i18n.t('workspace.actions.edit') }}</span>
        </button>
      }
      @if (f.can(P.movimientos.crear)) {
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11 flex-col gap-1 rounded-xl py-2 h-auto"
          data-slot="duplicar"
          (click)="duplicar()"
        >
          <fin-icon name="copy" /><span class="text-sm">{{ f.i18n.t('movements.tablet.duplicate') }}</span>
        </button>
      }
      @if (puedeReversar()) {
        <button
          hlmBtn
          variant="destructive"
          type="button"
          class="min-h-11 flex-col gap-1 rounded-xl py-2 h-auto"
          data-slot="reversar"
          (click)="confirmando.set(true)"
        >
          <fin-icon name="trash" /><span class="text-sm">{{ f.i18n.t('workspace.actions.reverse') }}</span>
        </button>
      }
    </footer>
    <fin-confirm-dialog
      [open]="confirmando()"
      [title]="f.i18n.t('workspace.confirm.reverse.title')"
      [description]="f.i18n.t('workspace.confirm.reverse.description')"
      [confirmLabel]="f.i18n.t('workspace.confirm.reverse.action')"
      [cancelLabel]="f.i18n.t('workspace.confirm.cancel')"
      (confirmed)="reversar()"
      (dismissed)="confirmando.set(false)"
    />
  `,
})
export class MovimientosTabletaDetalleComponent {
  protected readonly f = inject(MovimientosFachada);
  private readonly comandos = inject(MovementCommands);
  protected readonly P = P;
  readonly movimiento = input.required<Movement>();
  readonly conCierre = input(false);
  readonly cerrar = output<void>();
  protected readonly confirmando = signal(false);

  protected readonly clase = computed(() => claseDeMovimiento(this.movimiento()));
  protected readonly colorDelMonto = computed(() => colorDeImporte(tipoDeMovimiento(this.movimiento())));
  protected readonly signo = computed(() => {
    const tipo = tipoDeMovimiento(this.movimiento());
    return tipo === 'ingreso' ? '+' : tipo === 'gasto' ? '−' : '';
  });
  protected readonly puedeReversar = computed(() => {
    const m = this.movimiento();
    return puedeReversar(m, this.f.store.account(m.accountId)?.type, (permiso) => this.f.can(permiso));
  });
  protected readonly datos = computed<readonly (readonly [string, string])[]>(() => {
    const m = this.movimiento();
    const t = (clave: string, parametros?: Record<string, string | number>) => this.f.i18n.t(clave, parametros);
    const fecha = new Intl.DateTimeFormat(this.f.store.preferences().locale, {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${m.date.slice(0, 10)}T00:00:00Z`));
    const filas: (readonly [string, string])[] = [
      [t('workspace.inspector.facts.date'), fecha],
      [t('workspace.inspector.facts.account'), this.f.cuentaDe(m)],
      [t('workspace.inspector.facts.category'), m.category || '—'],
      [
        t('workspace.inspector.facts.status'),
        t(m.status === 'pending' ? 'movements.column.effect.pending' : 'workspace.inspector.facts.confirmed'),
      ],
      [
        t('workspace.inspector.facts.responsibility'),
        m.person ? t('workspace.inspector.facts.loanedTo', { person: m.person }) : t('workspace.inspector.facts.own'),
      ],
    ];
    return filas.filter((fila) => fila[1] !== '');
  });

  protected editar(): void {
    const m = this.movimiento();
    this.f.store.open(m.kind, m.accountId, m);
  }

  protected duplicar(): void {
    const m = this.movimiento();
    this.f.store.open(m.kind, m.accountId, { ...m, id: '' });
  }

  protected async reversar(): Promise<void> {
    const m = this.movimiento();
    this.confirmando.set(false);
    try {
      const pagina = this.f.store.remoteMovementPage();
      await this.comandos.reversar(m);
      this.cerrar.emit();
      this.f.store.toast.set(this.f.i18n.t('workspace.messages.movementReversed'));
      await this.f.book.loadMovementPage(pagina);
    } catch (error) {
      this.f.store.toast.set(
        error instanceof Error ? error.message : this.f.i18n.t('workspace.messages.movementReverseFailed'),
      );
    }
  }
}
