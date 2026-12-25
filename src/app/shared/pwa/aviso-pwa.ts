import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ActualizacionPwa } from '@core/pwa/actualizacion.service';
import { ColaDeEnvios } from '@core/pwa/cola-de-envios';
import { Conexion } from '@core/pwa/conexion.service';
import type { EnvioPendiente } from '@core/pwa/repositorio-de-envios';
import { AppStore } from '@core/state/store';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { HlmButton } from '@spartan-ng/helm/button';

interface CuerpoLegible {
  readonly description?: string;
  readonly date?: string;
  readonly amount?: { readonly amount: string; readonly currency: string };
}

@Component({
  selector: 'fin-aviso-pwa',
  imports: [HlmButton, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'pointer-events-none fixed inset-x-0 bottom-0 z-[300] grid justify-items-center gap-2 p-3 pwa-safe-bottom max-[599.98px]:bottom-16',
  },
  template: `
    @if (!conexion.enLinea() && !store.form()) {
      <div
        role="status"
        data-testid="aviso-sin-conexion"
        class="pointer-events-auto max-w-[min(32rem,100%)] rounded-lg border border-border bg-card px-4 py-2.5 text-sm text-card-foreground shadow-lg"
      >
        {{ i18n.t('pwa.offline') }}
      </div>
    }
    @if (porEnviar() > 0 && !store.form()) {
      <div
        role="status"
        data-testid="aviso-por-enviar"
        class="max-w-[min(32rem,100%)] rounded-lg border border-border bg-card px-4 py-2.5 text-sm text-card-foreground shadow-lg"
      >
        {{ i18n.t('pwa.queue.title', { count: porEnviar() }) }}
      </div>
    }
    @if (rechazados().length > 0 && !store.form()) {
      <details
        data-testid="aviso-rechazados"
        class="pointer-events-auto max-h-[50dvh] w-[min(32rem,100%)] overflow-y-auto rounded-lg border border-border bg-card px-4 text-sm text-card-foreground shadow-lg"
      >
        <summary class="flex min-h-11 cursor-pointer items-center font-medium">
          {{ i18n.t('pwa.queue.rejected', { count: rechazados().length }) }}
        </summary>
        <ul class="grid gap-3 pb-3">
          @for (envio of rechazados(); track envio.id) {
            <li class="grid gap-1 border-t border-border pt-3">
              <strong>{{ resumen(envio) }}</strong>
              <span class="text-muted-foreground">{{ envio.rechazo }}</span>
              <span class="flex flex-wrap gap-2">
                <button
                  hlmBtn
                  size="sm"
                  class="min-h-11"
                  type="button"
                  [disabled]="cola.enviando()"
                  (click)="cola.reintentar(envio)"
                >
                  {{ i18n.t('pwa.queue.retry') }}
                </button>
                <button
                  hlmBtn
                  size="sm"
                  variant="ghost"
                  class="min-h-11"
                  type="button"
                  [disabled]="cola.enviando()"
                  (click)="porDescartar.set(envio)"
                >
                  {{ i18n.t('pwa.queue.discard') }}
                </button>
              </span>
            </li>
          }
        </ul>
      </details>
    }
    <fin-confirm-dialog
      [open]="porDescartar() !== null"
      [title]="i18n.t('pwa.queue.discardTitle')"
      [description]="i18n.t('pwa.queue.discardDetail')"
      [confirmLabel]="i18n.t('pwa.queue.discard')"
      [cancelLabel]="i18n.t('pwa.queue.cancel')"
      (confirmed)="descartar()"
      (dismissed)="porDescartar.set(null)"
    />
    @if (actualizacion.versionNueva()) {
      <div
        role="status"
        data-testid="aviso-version-nueva"
        class="pointer-events-auto flex max-w-[min(32rem,100%)] flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-2.5 text-sm text-card-foreground shadow-lg"
      >
        <span>{{ i18n.t('pwa.updateAvailable') }}</span>
        <button hlmBtn size="sm" class="min-h-11" type="button" (click)="actualizacion.actualizar()">
          {{ i18n.t('pwa.update') }}
        </button>
      </div>
    }
    @if (actualizacion.falloDeInstalacion()) {
      <div
        role="alert"
        data-testid="aviso-fallo-version"
        class="pointer-events-auto flex max-w-[min(32rem,100%)] flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-2.5 text-sm text-card-foreground shadow-lg"
      >
        <span>{{ i18n.t('pwa.updateFailed') }}</span>
        <button
          hlmBtn
          size="sm"
          variant="ghost"
          class="min-h-11"
          type="button"
          (click)="actualizacion.descartarFallo()"
        >
          {{ i18n.t('pwa.dismiss') }}
        </button>
      </div>
    }
  `,
})
export class AvisoPwaComponent {
  readonly i18n = inject(I18nService);
  readonly conexion = inject(Conexion);
  readonly actualizacion = inject(ActualizacionPwa);
  readonly store = inject(AppStore);
  readonly cola = inject(ColaDeEnvios);
  readonly rechazados = computed(() => this.cola.envios().filter((envio) => envio.rechazo));
  readonly porEnviar = computed(() => this.cola.envios().length - this.rechazados().length);
  readonly porDescartar = signal<EnvioPendiente | null>(null);

  resumen({ cuerpo }: EnvioPendiente): string {
    const exterior = cuerpo as Record<string, CuerpoLegible | undefined> & CuerpoLegible;
    const { description, amount, date } = exterior.movement ?? exterior.purchase ?? exterior;
    return [description || this.i18n.t('pwa.queue.movement'), amount && `${amount.currency} ${amount.amount}`, date]
      .filter(Boolean)
      .join(' · ');
  }

  descartar(): void {
    const envio = this.porDescartar();
    this.porDescartar.set(null);
    if (envio) void this.cola.descartar(envio);
  }
}
