import { Component, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ConsultaOffline } from '@core/pwa/consulta-offline.service';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { BorradoresOfflinePanel } from './borradores-offline-panel';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';

@Component({
  selector: 'fin-consulta-offline-vista',
  imports: [HlmButton, HlmInput, BorradoresOfflinePanel],
  template: `
    <main class="min-h-dvh bg-background text-foreground px-4 py-6 sm:px-8" data-testid="consulta-offline">
      <section
        class="mx-auto grid max-w-2xl gap-4 rounded-card border border-border bg-card p-4 sm:p-6"
        aria-labelledby="offline-title"
      >
        <header class="grid gap-2">
          <p class="text-sm font-medium text-muted-foreground" role="status" data-testid="aviso-sin-conexion">
            {{ i18n.t('offline.readOnly') }}
          </p>
          <h1 id="offline-title" class="text-xl font-semibold">{{ i18n.t('offline.title') }}</h1>
          <p class="text-sm text-muted-foreground">{{ i18n.t('offline.notSession') }}</p>
        </header>
        @if (offline.copia(); as lectura) {
          <div class="grid gap-1 rounded-card border border-border p-3">
            <p class="font-medium">{{ lectura.copia.organizacion }}</p>
            <p class="text-sm">{{ i18n.t('offline.lastUpdated', { date: fechaLocal(lectura.confirmadaEn) }) }}</p>
            <p class="text-sm">{{ i18n.t('offline.balanceDate', { date: lectura.copia.fechaDeSaldos }) }}</p>
            <p class="text-sm text-muted-foreground">
              {{ i18n.t('offline.expiresAt', { date: fechaLocal(lectura.expiraEn) }) }}
            </p>
          </div>
          <div class="min-w-0 grid gap-2" data-testid="saldos-offline">
            @for (saldo of lectura.copia.saldos; track $index) {
              <div class="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border py-2">
                <div class="min-w-0 break-words">
                  <p class="font-medium">{{ saldo.nombre }}</p>
                  <p class="text-xs text-muted-foreground">
                    {{ i18n.t(saldo.tipo === 'tarjeta' ? 'offline.cardDebt' : 'offline.accountBalance') }}
                  </p>
                </div>
                <span class="self-center break-all text-end tabular-nums">{{ saldo.moneda }} {{ saldo.importe }}</span>
              </div>
            } @empty {
              <p class="text-sm text-muted-foreground">{{ i18n.t('offline.emptyBalances') }}</p>
            }
          </div>
          <fin-borradores-offline-panel />
          <button hlmBtn type="button" variant="outline" (click)="offline.cerrarLectura()">
            {{ i18n.t('offline.lock') }}
          </button>
        } @else if (offline.disponible()) {
          <form class="grid gap-2" (submit)="$event.preventDefault(); desbloquear(frase)">
            <label for="offline-unlock" class="text-sm font-medium">{{ i18n.t('offline.secret') }}</label>
            <input
              #frase
              hlmInput
              id="offline-unlock"
              autocomplete="off"
              type="password"
              maxlength="256"
              required
              [disabled]="ocupado()"
            />
            @if (error()) {
              <p role="alert" class="text-sm text-destructive">{{ i18n.t('offline.unlockError') }}</p>
            }
            <button hlmBtn type="submit" [disabled]="ocupado()">{{ i18n.t('offline.unlock') }}</button>
          </form>
        } @else {
          <p role="status" class="rounded-card bg-muted p-3 text-sm">{{ i18n.t('offline.noCopy') }}</p>
        }
        <div class="grid gap-2 sm:grid-cols-2">
          @if (offline.disponible() || offline.copia()) {
            <button hlmBtn type="button" variant="outline" (click)="offline.invalidar(); error.set(false)">
              {{ i18n.t('offline.remove') }}
            </button>
          }
          <button hlmBtn type="button" variant="outline" (click)="cerrarSesion()">
            {{ i18n.t('offline.logout') }}
          </button>
        </div>
      </section>
    </main>
  `,
})
export class ConsultaOfflineVista {
  readonly offline = inject(ConsultaOffline);
  readonly i18n = inject(I18nService);
  private readonly arranque = inject(RemoteBootstrap);
  readonly ocupado = signal(false);
  readonly error = signal(false);
  fechaLocal(ms: number): string {
    return new Date(ms).toLocaleString();
  }
  async desbloquear(campo: HTMLInputElement): Promise<void> {
    if (this.ocupado()) return;
    const frase = campo.value;
    campo.value = '';
    this.ocupado.set(true);
    this.error.set(false);
    try {
      await this.offline.desbloquear(frase);
    } catch {
      this.error.set(true);
    } finally {
      this.ocupado.set(false);
    }
  }
  cerrarSesion(): void {
    void this.arranque.cerrarSesion();
  }
}
