import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { BorradoresOffline } from '@core/pwa/borradores-offline.service';
import { BorradoresOfflinePanel } from '@shared/pwa/borradores-offline-panel';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { ConsultaOffline } from '@core/pwa/consulta-offline.service';
import { prepararShellOffline } from '@core/pwa/preparar-shell-offline';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';

@Component({
  selector: 'fin-configurar-consulta-offline',
  imports: [HlmButton, HlmInput, BorradoresOfflinePanel],
  template: `
    @if (visible()) {
      <article class="grid min-w-0 gap-3 rounded-card border border-border bg-card p-4" data-testid="offline-settings">
        <header>
          <h2 class="text-base font-semibold">{{ i18n.t('offline.title') }}</h2>
          <p class="text-sm text-muted-foreground">{{ i18n.t('offline.description') }}</p>
        </header>
        <form class="grid gap-2" (submit)="$event.preventDefault(); guardar(frase, confirmar)">
          <label for="offline-secret" class="text-sm font-medium">{{ i18n.t('offline.secret') }}</label>
          <input
            #frase
            hlmInput
            id="offline-secret"
            type="password"
            autocomplete="off"
            minlength="12"
            maxlength="256"
            required
            [disabled]="ocupado()"
          />
          <label for="offline-confirm" class="text-sm font-medium">{{ i18n.t('offline.confirmSecret') }}</label>
          <input
            #confirmar
            hlmInput
            id="offline-confirm"
            type="password"
            autocomplete="off"
            minlength="12"
            maxlength="256"
            required
            [disabled]="ocupado()"
          />
          @if (borradores.puedePreparar() && !borradores.tieneBoveda()) {
            <label class="flex min-w-0 items-start gap-2 text-sm">
              <input
                type="checkbox"
                class="mt-1"
                [checked]="activarBorradores()"
                (change)="activarBorradores.set($any($event.target).checked)"
                [disabled]="ocupado()"
                data-testid="offline-drafts-optin"
              />
              {{ i18n.t('offline.drafts.optin') }}
            </label>
          }
          @if (borradores.tieneBoveda()) {
            <p class="text-sm text-muted-foreground">{{ i18n.t('offline.drafts.originalSecret') }}</p>
          }
          @if (estado() === 'mismatch') {
            <p role="alert" class="text-sm text-destructive">{{ i18n.t('offline.secretMismatch') }}</p>
          }
          @if (estado() === 'error') {
            <p role="alert" class="text-sm text-destructive">{{ i18n.t('offline.saveError') }}</p>
          }
          @if (estado() === 'saved' && offline.disponible()) {
            <p role="status" class="text-sm text-success">{{ i18n.t('offline.saved') }}</p>
          }
          @if (borradores.resultadoPreparacion() === 'preparada') {
            <p role="status" class="text-sm text-success">{{ i18n.t('offline.drafts.prepared') }}</p>
          }
          @if (borradores.resultadoPreparacion() === 'existenteOError') {
            <p role="status" class="text-sm">{{ i18n.t('offline.drafts.vaultError') }}</p>
          }
          <div class="grid gap-2 sm:flex sm:flex-wrap">
            <button hlmBtn type="submit" [disabled]="ocupado()">
              {{ i18n.t(offline.disponible() ? 'offline.refresh' : 'offline.save') }}
            </button>
            @if (offline.disponible()) {
              <button
                hlmBtn
                type="button"
                variant="outline"
                [disabled]="ocupado()"
                (click)="offline.invalidar(); estado.set('idle')"
              >
                {{ i18n.t('offline.remove') }}
              </button>
            }
          </div>
        </form>
        @if (borradores.puedeRecuperar()) {
          <section class="grid gap-2 border-t border-border pt-3" data-testid="offline-drafts-online">
            <h3 class="font-semibold">{{ i18n.t('offline.drafts.title') }}</h3>
            @if (!borradores.modo()) {
              <form class="grid gap-2" (submit)="$event.preventDefault(); revisar(fraseBorradores)">
                <label class="text-sm" for="offline-drafts-unlock">{{ i18n.t('offline.secret') }}</label>
                <input
                  hlmInput
                  #fraseBorradores
                  id="offline-drafts-unlock"
                  type="password"
                  autocomplete="off"
                  maxlength="256"
                  required
                  [disabled]="borradores.ocupado()"
                />
                <button
                  hlmBtn
                  type="submit"
                  variant="outline"
                  [disabled]="borradores.ocupado()"
                  data-testid="offline-drafts-review"
                >
                  {{ i18n.t('offline.drafts.review') }}
                </button>
              </form>
            } @else {
              <fin-borradores-offline-panel />
              @if (borradores.modo() === 'revision') {
                <button
                  hlmBtn
                  type="button"
                  [disabled]="borradores.ocupado()"
                  (click)="autorizar()"
                  data-testid="offline-drafts-authorize"
                >
                  {{ i18n.t('offline.drafts.authorize') }}
                </button>
              }
              <button hlmBtn type="button" variant="outline" (click)="borradores.cerrar()">
                {{ i18n.t('offline.lock') }}
              </button>
            }
            @if (errorRevision()) {
              <p role="alert" class="text-sm text-destructive">{{ i18n.t('offline.drafts.vaultError') }}</p>
            }
          </section>
        }
      </article>
    }
  `,
})
export class ConfigurarConsultaOffline {
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly funciones = inject(FEATURES);
  private readonly arranque = inject(RemoteBootstrap);
  readonly offline = inject(ConsultaOffline);
  readonly borradores = inject(BorradoresOffline);
  readonly activarBorradores = signal(false);
  readonly errorRevision = signal(false);
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.borradores.modo() !== 'offline') this.borradores.cerrar();
    });
  }
  async revisar(campo: HTMLInputElement): Promise<void> {
    const frase = campo.value;
    campo.value = '';
    this.errorRevision.set(false);
    this.errorRevision.set(!(await this.borradores.revisar(frase)));
  }
  async autorizar(): Promise<void> {
    this.errorRevision.set(!(await this.borradores.autorizarRevision()));
  }
  readonly i18n = inject(I18nService);
  readonly ocupado = signal(false);
  readonly estado = signal<'idle' | 'mismatch' | 'error' | 'saved'>('idle');
  readonly visible = computed(
    () => this.store.remoteState() === 'ready' && this.caps.allows(P.cuentas.ver) && this.funciones.enabled('accounts'),
  );

  async guardar(campo: HTMLInputElement, confirmar: HTMLInputElement): Promise<void> {
    if (this.ocupado() || !this.visible()) return;
    const frase = campo.value;
    const coincide = frase === confirmar.value;
    campo.value = confirmar.value = '';
    if (!coincide || frase.length < 12 || frase.length > 256) {
      this.estado.set('mismatch');
      return;
    }
    this.ocupado.set(true);
    this.estado.set('idle');
    try {
      // La copia se solicita únicamente por esta acción explícita y requiere
      // una respuesta online nueva; si la red falla no se conserva el borrador.
      await prepararShellOffline();
      const desde = Date.now();
      await this.arranque.actualizarDatos();
      if (!this.visible()) throw new Error('La sesión cambió.');
      await this.offline.guardar(frase, desde, this.activarBorradores());
      this.activarBorradores.set(false);
      this.estado.set('saved');
    } catch {
      this.estado.set('error');
    } finally {
      this.ocupado.set(false);
    }
  }
}
