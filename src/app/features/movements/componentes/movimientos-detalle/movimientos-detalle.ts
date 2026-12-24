import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { P } from '@core/modelo';
import type { Movement } from '@core/state';
import {
  IconoDeMovimientoComponent,
  claseDeMovimiento,
  colorDeImporte,
  tipoDeMovimiento,
  estadoDeMovimiento,
  signoVisibleDeMovimiento,
} from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { IconComponent } from '@ui/icon/icon';
import { MovementsFachada } from '../../movements.fachada';

@Component({
  selector: 'app-movimientos-detalle',
  imports: [
    HlmButton,
    HlmTooltip,
    ChipEstadoComponent,
    ConfirmDialogComponent,
    IconComponent,
    IconoDeMovimientoComponent,
  ],
  host: { class: 'flex h-full min-h-0 flex-col', 'data-slot': 'tableta-detalle' },
  template: `
    @let m = movimiento();
    <header class="flex items-start gap-3">
      <fin-icono-de-movimiento
        [clase]="clase()"
        [cuadrado]="true"
        [grande]="true"
        [icono]="f.categoriaConocida(m.category) ? f.iconoDe(m.category) : null"
        [color]="f.colorDe(m.category)"
      />
      <div class="min-w-0 flex-1">
        <h2 class="line-clamp-2 text-sm font-medium break-words" data-slot="concepto">{{ m.description }}</h2>
        <p
          class="text-2xl leading-tight font-bold break-words tabular-nums"
          data-slot="monto-del-movimiento"
          [class]="colorDelMonto()"
        >
          {{ signo() }}{{ f.importeDe(m) }}
        </p>
        @if (m.status === 'pending' || m.anulado) {
          <fin-chip-estado class="mt-2" [tono]="m.anulado ? 'neutro' : 'aviso'">{{
            f.i18n.t('movements.column.status.' + estadoDe(m))
          }}</fin-chip-estado>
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
    <dl class="mt-3 min-h-0 flex-1 divide-y divide-border overflow-y-auto" data-slot="datos-del-movimiento">
      @for (dato of datos(); track dato[0]) {
        <div class="flex min-h-11 items-center justify-between gap-4 py-2">
          <dt class="shrink-0 text-sm text-muted-foreground">{{ dato[0] }}</dt>
          <dd class="m-0 min-w-0 text-end text-sm font-semibold break-words">{{ dato[1] }}</dd>
        </div>
      }
    </dl>
    <footer class="mt-3 flex shrink-0 gap-2 empty:hidden" data-slot="acciones-del-detalle">
      @if (!m.anulado && f.can(P.movimientos.editar)) {
        <button hlmBtn type="button" class="min-h-11 flex-1 gap-2 rounded-xl" data-slot="editar" (click)="editar()">
          <fin-icon name="edit" />{{ f.i18n.t('workspace.actions.edit') }}
        </button>
      }
      @if (f.can(P.movimientos.crear)) {
        <button
          hlmBtn
          variant="secondary"
          size="icon"
          type="button"
          class="size-11 rounded-xl"
          data-slot="duplicar"
          [attr.aria-label]="f.i18n.t('movements.tablet.duplicate')"
          [hlmTooltip]="f.i18n.t('movements.tablet.duplicate')"
          (click)="duplicar()"
        >
          <fin-icon name="copy" />
        </button>
      }
      @if (puedeReversar()) {
        <button
          hlmBtn
          variant="secondary"
          size="icon"
          type="button"
          class="size-11 rounded-xl text-destructive"
          data-slot="reversar"
          [attr.aria-label]="f.i18n.t('workspace.actions.reverse')"
          [hlmTooltip]="f.i18n.t('workspace.actions.reverse')"
          (click)="confirmando.set(true)"
        >
          <fin-icon name="undo" />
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
export class MovimientosDetalleComponent {
  protected readonly f = inject(MovementsFachada);
  protected readonly P = P;
  readonly movimiento = input.required<Movement>();
  readonly conCierre = input(false);
  readonly cerrar = output<void>();
  protected readonly confirmando = signal(false);

  protected readonly clase = computed(() => claseDeMovimiento(this.movimiento()));
  protected readonly colorDelMonto = computed(() => colorDeImporte(tipoDeMovimiento(this.movimiento())));
  protected readonly signo = computed(() => {
    return signoVisibleDeMovimiento(this.movimiento());
  });
  protected readonly estadoDe = estadoDeMovimiento;
  protected readonly puedeReversar = computed(() => {
    return this.f.puedeReversar(this.movimiento());
  });
  protected readonly datos = computed<readonly (readonly [string, string])[]>(() => {
    const m = this.movimiento();
    const t = (clave: string, parametros?: Record<string, string | number>) => this.f.i18n.t(clave, parametros);
    const fecha = this.f.fechaLarga(m.date);
    const filas: (readonly [string, string])[] = [
      [t('workspace.inspector.facts.date'), fecha],
      [t('workspace.inspector.facts.account'), this.f.cuentaDe(m)],
      [t('workspace.inspector.facts.product'), this.f.productoDe(m)],
      [
        t('workspace.inspector.facts.nature'),
        t(
          m.sinFlujo
            ? 'movements.column.effect.neutral'
            : m.amount < 0
              ? 'movements.column.effect.debit'
              : 'movements.column.effect.credit',
        ),
      ],
      [t('workspace.inspector.facts.originalCurrency'), this.f.monedaOriginalDe(m)],
      [t('workspace.inspector.facts.category'), m.category || '—'],
      [
        t('workspace.inspector.facts.status'),
        t(
          m.status === 'pending'
            ? 'movements.column.effect.pending'
            : 'movements.column.status.' + estadoDeMovimiento(m),
        ),
      ],
      [
        t('workspace.inspector.facts.responsibility'),
        m.person ? t('workspace.inspector.facts.loanedTo', { person: m.person }) : t('workspace.inspector.facts.own'),
      ],
    ];
    return filas.filter((fila) => fila[1] !== '');
  });

  protected editar(): void {
    this.f.editar(this.movimiento());
  }

  protected duplicar(): void {
    this.f.duplicar(this.movimiento());
  }

  protected async reversar(): Promise<void> {
    this.confirmando.set(false);
    await this.f.reversar(this.movimiento());
  }
}
