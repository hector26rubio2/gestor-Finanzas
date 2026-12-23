import { Component, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { BorradoresOffline } from '@core/pwa/borradores-offline.service';
import type { BorradorOffline } from '@core/pwa/borrador-offline';
import { todayIso } from '@core/utils/dates';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';

@Component({
  selector: 'fin-borradores-offline-panel',
  imports: [HlmButton, HlmInput],
  template: `
    @if (cola.modo(); as modo) {
      <section
        class="grid min-w-0 gap-3 rounded-card border border-border bg-background p-3"
        data-testid="offline-drafts"
      >
        <h2 class="font-semibold">{{ i18n.t('offline.drafts.title') }}</h2>
        <p class="text-sm text-muted-foreground">{{ i18n.t('offline.drafts.notPosted') }}</p>
        @if (modo === 'offline' && cola.catalogo(); as catalogo) {
          @if (catalogo.cuentas.length) {
            <form
              class="grid min-w-0 gap-2"
              (submit)="$event.preventDefault(); guardar(tipo, cuenta, fecha, importe, descripcion)"
            >
              <label class="grid gap-1 text-sm"
                >{{ i18n.t('offline.drafts.type') }}
                <select
                  #tipo
                  class="min-h-11 min-w-0 rounded-md border border-border bg-card px-2"
                  [disabled]="cola.ocupado()"
                >
                  <option value="gasto">{{ i18n.t('form.movement.type.expense') }}</option>
                  <option value="ingreso">{{ i18n.t('form.movement.type.income') }}</option>
                </select>
              </label>
              <label class="grid gap-1 text-sm"
                >{{ i18n.t('workspace.inspector.facts.account') }}
                <select
                  #cuenta
                  class="min-h-11 min-w-0 rounded-md border border-border bg-card px-2"
                  required
                  [disabled]="cola.ocupado()"
                >
                  @for (c of catalogo.cuentas; track c.id) {
                    <option [value]="c.id">{{ c.nombre }}</option>
                  }
                </select>
              </label>
              <label class="grid gap-1 text-sm"
                >{{ i18n.t('form.movement.field.date') }}
                <input hlmInput #fecha type="date" [value]="hoy" [max]="hoy" required [disabled]="cola.ocupado()" />
              </label>
              <label class="grid gap-1 text-sm"
                >{{ i18n.t('form.field.amount') }} ({{ catalogo.monedaBase }})
                <input
                  hlmInput
                  #importe
                  type="text"
                  inputmode="decimal"
                  maxlength="29"
                  required
                  [disabled]="cola.ocupado()"
                />
              </label>
              <label class="grid gap-1 text-sm"
                >{{ i18n.t('form.movement.field.description') }}
                <input hlmInput #descripcion type="text" maxlength="500" required [disabled]="cola.ocupado()" />
              </label>
              @if (error()) {
                <p role="alert" class="text-sm text-destructive">{{ i18n.t('offline.drafts.invalid') }}</p>
              }
              @if (guardado()) {
                <p role="status" class="text-sm text-success">{{ i18n.t('offline.drafts.saved') }}</p>
              }
              <button hlmBtn type="submit" [disabled]="cola.ocupado()" data-testid="offline-draft-save">
                {{ i18n.t('offline.drafts.save') }}
              </button>
            </form>
          } @else {
            <p class="text-sm">{{ i18n.t('offline.drafts.noAccounts') }}</p>
          }
          <p class="text-xs text-muted-foreground">{{ i18n.t('offline.drafts.afterReconnect') }}</p>
        }
        @if (modo === 'revision') {
          <p class="rounded-md bg-muted p-2 text-sm">{{ i18n.t('offline.drafts.reviewWarning') }}</p>
        }
        <ul class="grid min-w-0 gap-2">
          @for (b of cola.borradores(); track b.id) {
            <li class="grid min-w-0 gap-1 rounded-md border border-border p-3" data-testid="offline-draft-row">
              <strong class="text-sm break-words">{{ b.cuerpo.description }}</strong>
              <p class="text-xs text-muted-foreground break-words">{{ b.cuerpo.date }} · {{ cuentaDe(b) }}</p>
              <p class="font-semibold tabular-nums break-all">
                {{ b.cuerpo.kind === 1 ? '+' : '-' }} {{ b.cuerpo.amount.currency }} {{ b.cuerpo.amount.amount }}
              </p>
              <p class="text-sm" role="status">
                {{ i18n.t(cola.sincronizando().has(b.id) ? 'offline.drafts.syncing' : 'offline.drafts.' + b.estado) }}
              </p>
              @if (b.motivo) {
                <p class="text-xs text-destructive">{{ i18n.t('offline.drafts.reason.' + b.motivo) }}</p>
              }
              @if (modo === 'online' && b.estado === 'pendiente') {
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  [disabled]="cola.sincronizando().size > 0"
                  data-testid="offline-draft-sync"
                  (click)="cola.sincronizar(b.id)"
                >
                  {{ i18n.t('offline.drafts.retry') }}
                </button>
              }
            </li>
          } @empty {
            <li class="text-sm text-muted-foreground">{{ i18n.t('offline.drafts.empty') }}</li>
          }
        </ul>
      </section>
    }
  `,
})
export class BorradoresOfflinePanel {
  readonly cola = inject(BorradoresOffline);
  readonly i18n = inject(I18nService);
  readonly hoy = todayIso();
  readonly error = signal(false);
  readonly guardado = signal(false);
  cuentaDe(b: BorradorOffline): string {
    return (
      this.cola.catalogo()?.cuentas.find((c) => c.id === b.cuerpo.links.account)?.nombre ??
      this.i18n.t('offline.drafts.reason.cuenta')
    );
  }
  async guardar(
    tipo: HTMLSelectElement,
    cuenta: HTMLSelectElement,
    fecha: HTMLInputElement,
    importe: HTMLInputElement,
    descripcion: HTMLInputElement,
  ) {
    this.error.set(false);
    this.guardado.set(false);
    const hecho = await this.cola.guardar({
      tipo: tipo.value === 'ingreso' ? 'ingreso' : 'gasto',
      cuentaId: cuenta.value,
      fecha: fecha.value,
      importe: importe.value.trim().replace(',', '.'),
      descripcion: descripcion.value,
    });
    if (hecho) {
      importe.value = descripcion.value = '';
      this.guardado.set(true);
    } else this.error.set(true);
  }
}
