import { Component, inject, input } from '@angular/core';
import { MovementsFachada } from '../../movements.fachada';

@Component({
  selector: 'app-movimientos-flujo-de-cuentas',
  host: { class: 'contents' },
  template: `
    @if (f.flujoDeCuentas(); as flujo) {
      <section
        class="min-w-0 rounded-card border border-border bg-card py-2"
        [class]="
          compacto()
            ? 'flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3'
            : 'flex flex-wrap items-baseline gap-x-5 gap-y-1 px-4'
        "
        [attr.data-presentacion]="compacto() ? 'compacta' : null"
        data-slot="flujo-de-cuentas"
        [attr.aria-label]="f.i18n.t('movements.cashFlow.label')"
        [attr.aria-busy]="f.flujoDeCuentasCargando()"
      >
        <h3 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.cashFlow.label') }}</h3>
        <dl
          class="min-w-0"
          [class]="
            compacto()
              ? 'flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs leading-tight'
              : 'flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm'
          "
          aria-live="polite"
        >
          <div
            class="min-w-0"
            [class]="compacto() ? 'flex flex-wrap items-baseline gap-x-1.5' : 'flex flex-wrap items-baseline gap-x-2'"
          >
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.cashFlow.in') }}</dt>
            <dd
              class="font-semibold tabular-nums"
              [class]="compacto() ? 'text-[clamp(0.75rem,1.7vw,0.9375rem)] whitespace-nowrap' : ''"
              data-slot="entradas-de-cuentas"
            >
              {{ f.flujoDeCuentasCargando() ? '—' : f.dinero(flujo.entradas) }}
            </dd>
          </div>
          <div
            class="min-w-0"
            [class]="compacto() ? 'flex flex-wrap items-baseline gap-x-1.5' : 'flex flex-wrap items-baseline gap-x-2'"
          >
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.cashFlow.out') }}</dt>
            <dd
              class="font-semibold tabular-nums"
              [class]="compacto() ? 'text-[clamp(0.75rem,1.7vw,0.9375rem)] whitespace-nowrap' : ''"
              data-slot="salidas-de-cuentas"
            >
              {{ f.flujoDeCuentasCargando() ? '—' : f.dinero(flujo.salidas) }}
            </dd>
          </div>
          <div
            class="min-w-0"
            [class]="compacto() ? 'flex flex-wrap items-baseline gap-x-1.5' : 'flex flex-wrap items-baseline gap-x-2'"
          >
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.cashFlow.net') }}</dt>
            <dd
              class="font-semibold tabular-nums"
              [class]="compacto() ? 'text-[clamp(0.75rem,1.7vw,0.9375rem)] whitespace-nowrap' : ''"
              data-slot="neto-de-cuentas"
            >
              {{ f.flujoDeCuentasCargando() ? '—' : f.dinero(flujo.neto) }}
            </dd>
          </div>
        </dl>
      </section>
    }
  `,
})
export class MovimientosFlujoDeCuentasComponent {
  readonly compacto = input(false);
  protected readonly f = inject(MovementsFachada);
}
