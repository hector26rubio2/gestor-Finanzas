import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-persona-historial',
  imports: [HlmButton],
  host: { class: 'grid min-w-0 gap-3', 'data-slot': 'historial-de-persona' },
  template: `
    @for (deuda of fachada.deudasDeLaElegida(); track deuda.id) {
      <article class="grid gap-2 rounded-card border border-border bg-card p-3.5 shadow-card">
        <header class="flex flex-wrap items-start justify-between gap-3">
          <div class="grid min-w-0">
            <strong class="whitespace-normal [overflow-wrap:anywhere] text-sm">{{
              fachada.detalleDeDeuda(deuda)
            }}</strong>
            <small class="text-xs text-muted-foreground" data-tour="deuda-columna-comportamiento"
              >{{ fachada.tipoDeDeuda(deuda) }} · {{ fachada.estadoDeDeuda(deuda) }}</small
            >
          </div>
          <strong class="shrink-0 text-sm tabular-nums" data-tour="deuda-columna-pendiente">{{
            fachada.importe(deuda.pendiente, deuda.moneda)
          }}</strong>
        </header>
        <dl class="grid grid-cols-2 [overflow-wrap:anywhere] gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <dt data-tour="deuda-columna-valor">{{ fachada.i18n.t('people.debts.column.value') }}</dt>
          <dd class="text-end tabular-nums text-foreground">{{ fachada.importe(deuda.valor, deuda.moneda) }}</dd>
          <dt data-tour="deuda-columna-cuota">{{ fachada.i18n.t('people.debts.column.installment') }}</dt>
          <dd class="text-end tabular-nums text-foreground">{{ fachada.cuotaDe(deuda) }}</dd>
          <dt data-tour="deuda-columna-numero">{{ fachada.i18n.t('people.debts.column.installmentNumber') }}</dt>
          <dd class="text-end text-foreground">{{ fachada.numeroDeCuota(deuda) }}</dd>
          @if (fachada.proximaCuotaDe(deuda); as proxima) {
            <dt>{{ fachada.i18n.t('compromisos.proximaCuota') }}</dt>
            <dd class="text-end tabular-nums text-foreground" data-slot="proxima-cuota">{{ proxima }}</dd>
          }
        </dl>
        @if (deuda.abonos.length) {
          <div data-slot="historial-abonos" class="text-xs text-muted-foreground">
            <p class="font-semibold">{{ fachada.i18n.t('people.debts.history') }}</p>
            <ul>
              @for (abono of deuda.abonos; track $index) {
                <li>{{ fachada.textoDeAbono(abono, deuda.moneda) }}</li>
              }
            </ul>
          </div>
        }
        @if (fachada.puedeAbonar(deuda)) {
          <button
            hlmBtn
            variant="outline"
            type="button"
            class="min-h-11 justify-self-start"
            data-slot="abonar-deuda"
            (click)="fachada.abonar(deuda)"
          >
            {{ fachada.i18n.t('people.debts.pay') }}
          </button>
        }
      </article>
    } @empty {
      <p class="rounded-card border border-border bg-card p-4 text-sm text-muted-foreground shadow-card">
        {{ fachada.i18n.t('people.ficha.noDebts') }}
      </p>
    }
  `,
})
export class PersonaHistorialComponent {
  protected readonly fachada = inject(PeopleFachada);
}
