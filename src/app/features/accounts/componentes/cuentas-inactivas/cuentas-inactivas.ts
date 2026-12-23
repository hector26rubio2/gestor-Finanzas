import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { firstValueFrom } from 'rxjs';
import { type ApiAccount, type ApiCard, FinanceApiClient } from '@core/api';
import { I18nService } from '@core/i18n';
import { P, cardToViewAccount, toViewAccount } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { SaldosService } from '@core/session/saldos.service';
import { alcanceDeColor, recuperarColor } from '@core/state/colores-de-cuenta';
import { IconComponent } from '@ui/icon';
import { OverlayComponent } from '@ui/overlay';

type Inactiva = { tipo: 'cuenta'; dato: ApiAccount } | { tipo: 'tarjeta'; dato: ApiCard };

@Component({
  selector: 'fin-cuentas-inactivas',
  imports: [HlmButton, HlmTooltip, IconComponent, OverlayComponent],
  host: { class: 'flex justify-end min-w-0' },
  template: `
    @if (puedeLeer()) {
      <button
        hlmBtn
        type="button"
        size="sm"
        variant="ghost"
        class="min-h-11 min-w-11 shrink-0 gap-1.5"
        [attr.aria-label]="i18n.t('accounts.inactive.title')"
        [hlmTooltip]="compacto() ? i18n.t('accounts.inactive.title') : ''"
        (click)="abrir()"
      >
        <fin-icon name="pause" aria-hidden="true" />
        @if (!compacto()) {
          {{ i18n.t('accounts.inactive.title') }}
        }
      </button>
    }
    @if (abierta() && puedeLeer() && identidad() === identidadDeLectura()) {
      <fin-overlay [hlmTooltip]="compacto() ? i18n.t('accounts.inactive.title') : ''" (closed)="cerrar()">
        @if (cargando()) {
          <p role="status">{{ i18n.t('shell.loading') }}</p>
        } @else {
          @if (error()) {
            <p role="alert" class="text-destructive">{{ i18n.t(error()) }}</p>
            <button hlmBtn variant="outline" type="button" (click)="abrir()">{{ i18n.t('table.error.retry') }}</button>
          }
          <ul class="divide-y divide-border">
            @for (item of visibles(); track item.tipo + item.dato.id) {
              <li class="flex min-w-0 items-center justify-between gap-2 py-3">
                <div class="grid min-w-0 gap-0.5">
                  <strong class="wrap-break-word">{{ item.dato.name }}</strong>
                  <small class="text-muted-foreground"
                    >{{ item.dato.currency }}
                    @if (item.dato.lastFour) {
                      · {{ item.dato.lastFour }}
                    }
                  </small>
                </div>
                @if (puedeEditar(item)) {
                  <button
                    hlmBtn
                    type="button"
                    variant="outline"
                    class="min-h-11 shrink-0"
                    [attr.aria-label]="i18n.t('accounts.inactive.reactivateAria', { name: item.dato.name })"
                    [disabled]="!!guardando()"
                    (click)="reactivar(item)"
                  >
                    {{ i18n.t('accounts.inactive.reactivate') }}
                  </button>
                }
              </li>
            } @empty {
              @if (!error()) {
                <li class="text-sm text-muted-foreground py-3">{{ i18n.t('accounts.inactive.empty') }}</li>
              }
            }
          </ul>
        }
      </fin-overlay>
    }
  `,
})
export class CuentasInactivasComponent {
  readonly compacto = input(false);
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(FinanceApiClient);
  private readonly store = inject(AppStore);
  private readonly saldos = inject(SaldosService);
  private readonly caps = inject(CAPABILITIES);
  private readonly destruccion = inject(DestroyRef);
  protected readonly identidad = computed(() => alcanceDeColor(this.store.user()?.id, this.store.organization()?.id));
  protected readonly identidadDeLectura = signal<string | null>(null);
  protected readonly puedeLeer = computed(
    () => this.caps.allows(P.cuentas.ver) || this.caps.allows(P.cuentas.tarjetas.listar),
  );
  protected readonly abierta = signal(false);
  protected readonly cargando = signal(false);
  protected readonly guardando = signal<string | null>(null);
  protected readonly error = signal('');
  private readonly lista = signal<readonly Inactiva[]>([]);
  protected readonly visibles = computed(() => this.lista().filter((item) => this.puedeListar(item)));
  private numero = 0;

  private puedeListar(item: Inactiva): boolean {
    return this.caps.allows(item.tipo === 'tarjeta' ? P.cuentas.tarjetas.listar : P.cuentas.ver);
  }

  protected puedeEditar(item: Inactiva): boolean {
    return (
      this.puedeListar(item) && this.caps.allows(item.tipo === 'tarjeta' ? P.cuentas.tarjetas.editar : P.cuentas.editar)
    );
  }

  private vigente(identidad: string | null): boolean {
    return identidad !== null && !this.destruccion.destroyed && this.identidad() === identidad;
  }

  protected async abrir(): Promise<void> {
    const identidad = this.identidad();
    if (!this.vigente(identidad) || !this.puedeLeer()) return;
    const numero = ++this.numero;
    const vigente = () => this.vigente(identidad) && numero === this.numero;
    this.identidadDeLectura.set(identidad);
    this.abierta.set(true);
    this.cargando.set(true);
    this.error.set('');
    this.lista.set([]);
    try {
      const [cuentas, tarjetas] = await Promise.all([
        this.caps.allows(P.cuentas.ver) ? firstValueFrom(this.api.accounts()) : [],
        this.caps.allows(P.cuentas.tarjetas.listar) ? firstValueFrom(this.api.cards()) : [],
      ]);
      if (!vigente()) return;
      this.lista.set([
        ...cuentas.filter((dato) => !dato.isActive).map((dato): Inactiva => ({ tipo: 'cuenta', dato })),
        ...tarjetas.filter((dato) => !dato.isActive).map((dato): Inactiva => ({ tipo: 'tarjeta', dato })),
      ]);
    } catch {
      if (vigente()) this.error.set('accounts.inactive.failed');
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }

  protected cerrar(): void {
    ++this.numero;
    this.abierta.set(false);
    this.lista.set([]);
  }

  protected async reactivar(item: Inactiva): Promise<void> {
    const identidad = this.identidadDeLectura();
    if (this.guardando() || !this.puedeEditar(item) || !this.vigente(identidad)) return;
    const autorizado = () => this.vigente(identidad) && this.puedeEditar(item);
    this.guardando.set(item.dato.id);
    this.error.set('');
    try {
      // Releer antes del PUT para no sobrescribir condiciones o datos que cambiaron desde que se abrio el panel.
      const id = item.dato.id;
      let cuenta;
      if (item.tipo === 'tarjeta') {
        const actual = (await firstValueFrom(this.api.cards())).find((x) => x.id === id);
        if (!autorizado()) return;
        if (!actual?.terms) throw new Error();
        const guardada = actual.isActive
          ? actual
          : await firstValueFrom(
              this.api.updateCard(id, {
                name: actual.name,
                creditLimit: actual.creditLimit,
                cycle: actual.cycle,
                terms: actual.terms,
                issuer: actual.issuer,
                lastFour: actual.lastFour,
                isActive: true,
                issuerEntity: actual.issuerEntity?.id ?? null,
              }),
            );
        if (!autorizado()) return;
        if (!guardada.isActive) throw new Error();
        this.store.tarjetasCrudas.update((tarjetas) => [...tarjetas.filter((x) => x.id !== id), guardada]);
        cuenta = cardToViewAccount(guardada);
      } else {
        const actual = (await firstValueFrom(this.api.accounts())).find((x) => x.id === id);
        if (!autorizado()) return;
        if (!actual) throw new Error();
        const guardada = actual.isActive
          ? actual
          : await firstValueFrom(
              this.api.updateAccount(id, {
                name: actual.name,
                institution: actual.institution,
                lastFour: actual.lastFour,
                isDefault: actual.isDefault,
                isActive: true,
                issuerEntity: actual.issuerEntity?.id ?? null,
              }),
            );
        if (!autorizado()) return;
        if (!guardada.isActive) throw new Error();
        cuenta = toViewAccount(guardada);
      }
      // No crear saldo inicial ni movimientos. El bus de escrituras actualiza los saldos del servidor.
      const recuperada = recuperarColor(identidad, cuenta);
      this.store.saldosNoConfirmados.set(true);
      this.store.data.update((datos) => ({
        ...datos,
        accounts: [...datos.accounts.filter((x) => x.id !== id), recuperada],
      }));
      void this.saldos.refrescar();
      this.lista.update((lista) => lista.filter((x) => x.tipo !== item.tipo || x.dato.id !== id));
    } catch {
      if (this.vigente(identidad)) this.error.set('accounts.inactive.failed');
    } finally {
      this.guardando.set(null);
    }
  }
}
