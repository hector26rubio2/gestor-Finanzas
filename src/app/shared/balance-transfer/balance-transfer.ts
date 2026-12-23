import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { LedgerApi, type ApiBalanceTransferPreview, type CreateBalanceTransferBody } from '@core/api/ledger.api';
import { FinanceApiClient } from '@core/api';
import { type ApiObligation, OBLIGATION_DIRECTION } from '@core/api/obligations.api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { ApiRequestError } from '@core/http/api-http-client';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { OverlayComponent } from '@ui/overlay';

interface Origen {
  id: string;
  tipo: 'card' | 'obligation';
  label: string;
  currency: string;
}
interface Modelo {
  origen: string;
  destino: string;
  fecha: string;
  importe: string;
  importeDestino: string;
  tasa: string;
  tasaDestino: string;
  apr: string;
  cuotas: string;
  descripcion: string;
}

@Component({
  selector: 'fin-balance-transfer',
  imports: [FormsModule, HlmButton, HlmInput, OverlayComponent],
  templateUrl: './balance-transfer.html',
})
export class BalanceTransferComponent {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  private readonly ledger = inject(LedgerApi);
  private readonly api = inject(FinanceApiClient);
  private readonly caps = inject(CAPABILITIES);
  private readonly flags = inject(FEATURES);
  private readonly bootstrap = inject(RemoteBootstrap);
  private readonly obligaciones = signal<readonly ApiObligation[]>([]);
  readonly cards = computed(() => this.store.data().accounts.filter((x) => x.type === 'credit'));
  readonly modelo = signal<Modelo>({
    origen: '',
    destino: this.store.form()?.accountId ?? '',
    fecha: this.store.hoy(),
    importe: '',
    importeDestino: '',
    tasa: '',
    tasaDestino: '',
    apr: '',
    cuotas: '',
    descripcion: this.i18n.t('card.bucket.balanceTransfer'),
  });
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly cargando = signal(true);
  readonly confirmado = signal(false);
  readonly intentoIncierto = signal(false);
  readonly previo = signal<{ body: CreateBalanceTransferBody; view: ApiBalanceTransferPreview } | null>(null);
  readonly puede = computed(
    () =>
      this.flags.enabled('movements') &&
      this.caps.allows(P.movimientos.crear) &&
      this.caps.allows(P.movimientos.creditos.crear),
  );
  readonly origenes = computed<readonly Origen[]>(() => [
    ...(this.caps.allows(P.movimientos.pagos.crear)
      ? this.cards()
          .filter((x) => x.id !== this.modelo().destino)
          .map((x) => ({ id: x.id, tipo: 'card' as const, label: x.name + ' · ' + x.currency, currency: x.currency }))
      : []),
    ...(this.caps.allows(P.movimientos.prestamos.crear)
      ? this.obligaciones()
          .filter(
            (x) =>
              x.direction === OBLIGATION_DIRECTION.payable && x.status === 1 && Number(x.totalOutstanding.amount) > 0,
          )
          .map((x) => ({
            id: x.id,
            tipo: 'obligation' as const,
            label: `${x.description || x.counterparty.name} · ${x.totalOutstanding.currency} ${x.totalOutstanding.amount}`,
            currency: x.currency,
          }))
      : []),
  ]);
  readonly origen = computed(() => this.origenes().find((x) => x.id === this.modelo().origen));
  readonly destino = computed(() => this.cards().find((x) => x.id === this.modelo().destino));
  readonly distinta = computed(
    () => !!this.origen() && !!this.destino() && this.origen()!.currency !== this.destino()!.currency,
  );
  readonly base = this.store.baseCurrency;
  private key = crypto.randomUUID();
  constructor() {
    void this.cargar();
  }
  private async cargar(): Promise<void> {
    try {
      if (this.caps.allows(P.personas.obligaciones.listar) && this.caps.allows(P.movimientos.prestamos.crear))
        this.obligaciones.set(await firstValueFrom(this.api.obligations()));
    } catch {
      this.error.set(this.i18n.t('balanceTransfer.loadError'));
    } finally {
      this.cargando.set(false);
    }
  }
  cambiar(campo: keyof Modelo, valor: string): void {
    if (this.previo() || this.ocupado()) return;
    this.modelo.update((m) => ({
      ...m,
      [campo]: valor,
      ...(campo === 'destino' && valor === m.origen ? { origen: '' } : {}),
    }));
    this.error.set('');
  }
  private importe(texto: string): string {
    return texto.trim().replace(',', '.');
  }
  private body(): CreateBalanceTransferBody | null {
    const origen = this.origen(),
      destino = this.destino(),
      m = this.modelo();
    const amount = this.importe(m.importe),
      target = this.importe(m.importeDestino),
      rate = this.importe(m.tasa),
      targetRate = this.importe(m.tasaDestino);
    const dinero = (x: string) => /^\d+(?:\.\d+)?$/.test(x) && Number(x) > 0 && Number.isFinite(Number(x));
    const apr = Number(m.apr),
      installments = Number(m.cuotas);
    if (
      !origen ||
      !destino ||
      !dinero(amount) ||
      !m.apr.trim() ||
      !Number.isFinite(apr) ||
      apr < 0 ||
      apr > 1000 ||
      !Number.isInteger(installments) ||
      installments < 1 ||
      installments > 120 ||
      !m.fecha ||
      m.fecha > this.store.hoy() ||
      (origen.currency !== this.base() && !dinero(rate)) ||
      (this.distinta() && (!dinero(target) || (destino.currency !== this.base() && !dinero(targetRate))))
    )
      return null;
    return {
      date: m.fecha,
      amount: { amount, currency: origen.currency },
      destinationCard: destino.id,
      ...(origen.tipo === 'card' ? { sourceCard: origen.id } : { sourceObligation: origen.id }),
      apr,
      installments,
      idempotencyKey: this.key,
      description: m.descripcion.trim(),
      ...(origen.currency !== this.base() ? { rate } : {}),
      ...(this.distinta()
        ? {
            destinationAmount: { amount: target, currency: destino.currency },
            ...(destino.currency !== this.base() ? { destinationRate: targetRate } : {}),
          }
        : {}),
    };
  }
  async previsualizar(): Promise<void> {
    if (this.ocupado() || !this.puede()) return;
    const body = this.body();
    if (!body) {
      this.error.set(this.i18n.t('balanceTransfer.invalid'));
      return;
    }
    this.error.set('');
    this.ocupado.set(true);
    try {
      const view = await firstValueFrom(this.ledger.previewBalanceTransfer(body));
      this.previo.set({ body, view });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : this.i18n.t('balanceTransfer.invalid'));
    } finally {
      this.ocupado.set(false);
    }
  }
  editar(): void {
    if (!this.ocupado() && !this.intentoIncierto()) {
      this.previo.set(null);
      this.key = crypto.randomUUID();
      this.error.set('');
    }
  }
  async confirmar(): Promise<void> {
    const prev = this.previo();
    if (!prev || this.ocupado() || !this.puede() || this.confirmado()) return;
    this.error.set('');
    this.ocupado.set(true);
    try {
      this.intentoIncierto.set(true);
      const operation = await firstValueFrom(
        this.ledger.createBalanceTransfer({ ...prev.body, confirmation: prev.view.confirmation }),
      );
      if (
        operation.kind !== 8 ||
        operation.legs.length !== 2 ||
        !operation.legs.every((x) => x.links['operation'] === operation.id && x.effect === 0)
      )
        throw new Error(this.i18n.t('balanceTransfer.uncertain'));
      this.confirmado.set(true);
      this.store.invalidarListadoDeMovimientos();
      this.store.toast.set(this.i18n.t('balanceTransfer.saved'));
      this.store.form.set(null);
      void this.bootstrap.actualizarDatos().catch(() => undefined);
    } catch (e) {
      if (e instanceof ApiRequestError && e.status >= 400 && e.status < 500) this.intentoIncierto.set(false);
      this.error.set(
        this.intentoIncierto()
          ? this.i18n.t('balanceTransfer.uncertain')
          : e instanceof Error
            ? e.message
            : this.i18n.t('balanceTransfer.invalid'),
      );
    } finally {
      this.ocupado.set(false);
    }
  }
  cerrar(): void {
    if (!this.ocupado()) this.store.form.set(null);
  }
}
