import { cardToViewAccount, toViewAccount } from '@core/modelo/mappers/accounts.mapper';
import { completarPrioridad, PRIORIDAD_EN_PESOS, PRIORIDAD_EN_DOLARES } from '@core/api/card-buckets';
import { Injectable } from '@angular/core';
import { todayIso } from '@core/utils/dates';
import { firstValueFrom } from 'rxjs';
import type { ApiMovement } from '@core/api/ledger.api';
import type { ApiCard } from '@core/api/cards.api';
import { Account, type Movement } from '../modelo/view-model';
import { FinanceApiClient, viewTypeToAccountKind } from '@core/api/api-client';
import { baseCurrency, parseMoney } from '@core/utils/money';
import { I18nService } from '@core/i18n';
import { AppStore, type CondicionesDeTarjeta } from './store';
import { alcanceDeColor, guardarColor } from './colores-de-cuenta';
import { conPrioridad, conTasa, tarjetaAAccount, tasaAnualDeMensual } from './catalog-mappers';

/** Comandos de alta/edición de cuentas y tarjetas. */
const DIFERENCIA_DE_TASA_VISIBLE = 0.005;

@Injectable({ providedIn: 'root' })
export class AccountsCommands {
  private aperturaSinConfirmar: { readonly huella: string; readonly clave: string } | null = null;

  constructor(
    private readonly store: AppStore,
    private readonly client: FinanceApiClient,
    private readonly i18n: I18nService,
  ) {}

  async createAccount(
    name: string,
    type: Account['type'],
    opening: number,
    currency = baseCurrency(),
    exchangeRate?: number | string,
    credit?: CondicionesDeTarjeta,
    lastFour?: string,
    issuerId?: string,
    color?: string | null,
  ): Promise<Account> {
    const alcance = this.alcanceActual();
    const digitos = lastFour?.trim() || undefined;
    if (digitos && !/^\d{4}$/.test(digitos)) throw new Error(this.i18n.t('form.account.error.lastFour'));
    const anual = credit?.monthlyRate === undefined ? undefined : tasaAnualDeMensual(credit.monthlyRate);
    const tasaApi = String((anual ?? 0) / 100);
    if (opening < 0) throw new Error(this.i18n.t('form.account.error.openingNegative'));
    if (type === 'credit') {
      if (!credit || credit.limit <= 0) throw new Error(this.i18n.t('form.account.error.creditLimit'));
      const created = await firstValueFrom(
        this.client.createCard({
          name,
          currency,
          creditLimit: { amount: String(credit.limit), currency },
          cycle: { statementDay: credit.cutDay, paymentDueDay: credit.dueDay },
          terms: {
            purchaseApr: { rate: tasaApi },
            cashAdvanceApr: { rate: tasaApi },
            internationalPurchaseApr: { rate: tasaApi },
            deferredDefaultApr: { rate: tasaApi },
            minimumPaymentRate: { rate: '0' },
            minimumPaymentFloor: null,
            gracePeriodDays: 0,
            paymentPriority: credit.paymentPriority ?? null,
            foreignPaymentPriority: credit.foreignPaymentPriority ?? null,
            monthlyFee: credit.monthlyFee ? { amount: String(credit.monthlyFee), currency } : null,
            dualCurrency: credit.dualCurrency === true,
            applyPaymentPriority: credit.applyPaymentPriority !== false,
            ...(credit.chargesInterestOnSingleInstallment === undefined
              ? {}
              : { chargesInterestOnSingleInstallment: credit.chargesInterestOnSingleInstallment }),
          },
          lastFour: digitos ?? null,
          issuerEntity: credit.issuerId || null,
        }),
      );
      const tarjeta = guardarColor(alcance, tarjetaAAccount(created, credit), color);
      this.store.data.update((data) => ({ ...data, accounts: [...data.accounts, tarjeta] }));
      this.recordarTarjeta(created);
      return tarjeta;
    }
    const accountRequest = {
      name,
      kind: viewTypeToAccountKind(type),
      currency,
      lastFour: digitos ?? null,
      issuerEntity: issuerId || null,
    };
    const openingResult =
      opening === 0
        ? null
        : await firstValueFrom(
            this.client.createAccountWithOpening({
              account: accountRequest,
              openingBalance: { amount: String(Math.abs(opening)), currency },
              date: todayIso(),
              rate: currency === 'USD' ? String(exchangeRate) : null,
              rateAsOf: currency === 'USD' ? todayIso() : null,
              idempotencyKey: this.claveDeApertura(JSON.stringify([alcance, accountRequest, opening, exchangeRate])),
            }),
          );
    this.aperturaSinConfirmar = null;
    const created = openingResult?.account ?? (await firstValueFrom(this.client.createAccount(accountRequest)));
    const account: Account = guardarColor(
      alcance,
      {
        id: created.id,
        name: created.name,
        type,
        currency: created.currency,
        openingBalance: 0,
        lastFour: created.lastFour ?? undefined,
        issuerId: created.issuerEntity?.id,
      },
      color,
    );
    this.store.data.update((data) => ({ ...data, accounts: [...data.accounts, account] }));
    if (openingResult) {
      const movement = openingResult.openingMovement;
      this.store.data.update((data) => ({
        ...data,
        movements: [pataDeApertura(movement, created.id, name), ...data.movements],
      }));
    }
    return account;
  }

  private claveDeApertura(huella: string): string {
    if (this.aperturaSinConfirmar?.huella !== huella)
      this.aperturaSinConfirmar = { huella, clave: crypto.randomUUID() };
    return this.aperturaSinConfirmar.clave;
  }

  private verificarCuenta(inicial: Account, actual: Account) {
    if (
      inicial.name !== actual.name ||
      (inicial.lastFour ?? '') !== (actual.lastFour ?? '') ||
      (inicial.issuerId ?? '') !== (actual.issuerId ?? '') ||
      (inicial.type === 'credit' &&
        (inicial.limit !== actual.limit ||
          inicial.cutDay !== actual.cutDay ||
          inicial.dueDay !== actual.dueDay ||
          Math.abs((inicial.annualRate ?? 0) - (actual.annualRate ?? 0)) > DIFERENCIA_DE_TASA_VISIBLE ||
          (inicial.monthlyFee ?? 0) !== (actual.monthlyFee ?? 0) ||
          (inicial.dualCurrency ?? false) !== actual.dualCurrency ||
          (inicial.applyPaymentPriority ?? true) !== actual.applyPaymentPriority ||
          (inicial.chargesInterestOnSingleInstallment ?? false) !== actual.chargesInterestOnSingleInstallment ||
          completarPrioridad(inicial.paymentPriority, PRIORIDAD_EN_PESOS).join() !== actual.paymentPriority?.join() ||
          completarPrioridad(inicial.foreignPaymentPriority, PRIORIDAD_EN_DOLARES).join() !==
            actual.foreignPaymentPriority?.join()))
    )
      throw new Error(this.i18n.t('form.error.changedElsewhere'));
  }

  async updateAccount(
    account: Account,
    changes: {
      name: string;
      lastFour?: string;
      credit?: CondicionesDeTarjeta;
      issuerId?: string;
      color?: string | null;
    },
  ) {
    const alcance = this.alcanceActual();
    const name = changes.name.trim();
    if (!name) throw new Error(this.i18n.t('form.management.error.nameRequired'));
    const lastFour = changes.lastFour?.trim() || undefined;
    if (lastFour && !/^\d{4}$/.test(lastFour)) throw new Error(this.i18n.t('form.account.error.lastFour'));
    const credito = account.type === 'credit' ? changes.credit : undefined;
    if (account.type === 'credit' && (!credito || credito.limit <= 0))
      throw new Error(this.i18n.t('form.account.error.creditLimit'));
    if (credito) {
      const actual = (await firstValueFrom(this.client.cards())).find((card) => card.id === account.id);
      if (!actual) throw new Error(this.i18n.t('form.error.notFound'));
      this.verificarCuenta(account, cardToViewAccount(actual));
      const guardada = await firstValueFrom(
        this.client.updateCard(account.id, {
          name,
          creditLimit: { amount: String(credito.limit), currency: actual.currency },
          cycle: { statementDay: credito.cutDay, paymentDueDay: credito.dueDay },
          terms: conPrioridad(conTasa(actual.terms, credito.monthlyRate), credito, actual.currency),
          issuer: actual.issuer,
          lastFour: lastFour ?? null,
          isActive: actual.isActive,
          issuerEntity: credito.issuerId || null,
        }),
      );
      this.recordarTarjeta(guardada);
    } else {
      const actual = (await firstValueFrom(this.client.accounts())).find((item) => item.id === account.id);
      if (!actual) throw new Error(this.i18n.t('form.error.notFound'));
      this.verificarCuenta(account, toViewAccount(actual));
      await firstValueFrom(
        this.client.updateAccount(account.id, {
          name,
          institution: actual.institution,
          lastFour: lastFour ?? null,
          isDefault: actual.isDefault,
          isActive: actual.isActive,
          issuerEntity: changes.issuerId === undefined ? (actual.issuerEntity?.id ?? null) : changes.issuerId || null,
        }),
      );
    }

    const actualizada: Account = {
      ...account,
      name,
      lastFour,
      ...(credito
        ? {
            limit: credito.limit,
            cutDay: credito.cutDay,
            dueDay: credito.dueDay,
            issuerId: credito.issuerId || undefined,
            ...(credito.monthlyRate === undefined ? {} : { annualRate: tasaAnualDeMensual(credito.monthlyRate) }),
            ...(credito.paymentPriority ? { paymentPriority: credito.paymentPriority } : {}),
            ...(credito.foreignPaymentPriority ? { foreignPaymentPriority: credito.foreignPaymentPriority } : {}),
            monthlyFee: credito.monthlyFee || undefined,
            ...(credito.dualCurrency === undefined ? {} : { dualCurrency: credito.dualCurrency }),
            ...(credito.applyPaymentPriority === undefined
              ? {}
              : { applyPaymentPriority: credito.applyPaymentPriority }),
            ...(credito.chargesInterestOnSingleInstallment === undefined
              ? {}
              : { chargesInterestOnSingleInstallment: credito.chargesInterestOnSingleInstallment }),
          }
        : changes.issuerId === undefined
          ? {}
          : { issuerId: changes.issuerId || undefined }),
    };
    const guardada = guardarColor(alcance, actualizada, changes.color);
    this.store.data.update((data) => ({
      ...data,
      accounts: data.accounts.map((item) => (item.id === account.id ? guardada : item)),
    }));
    this.store.form.set(null);
  }

  private alcanceActual(): string | null {
    return alcanceDeColor(this.store.user()?.id, this.store.organization()?.id);
  }

  async desactivar(cuenta: Account): Promise<void> {
    if (cuenta.type === 'credit') await this.desactivarTarjeta(cuenta);
    else
      await firstValueFrom(
        this.client.updateAccount(cuenta.id, {
          name: cuenta.name,
          institution: cuenta.institution ?? null,
          lastFour: cuenta.lastFour ?? null,
          isDefault: false,
          isActive: false,
          issuerEntity: cuenta.issuerId ?? null,
        }),
      );
    this.store.data.update((data) => ({ ...data, accounts: data.accounts.filter((item) => item.id !== cuenta.id) }));
  }

  private async desactivarTarjeta(tarjeta: Account): Promise<void> {
    const conocida = this.store.tarjetasCrudas().find((item) => item.id === tarjeta.id);
    if (!conocida) throw new Error(this.i18n.t('form.error.notFound'));
    await firstValueFrom(
      this.client.updateCard(tarjeta.id, {
        name: conocida.name,
        creditLimit: conocida.creditLimit,
        cycle: conocida.cycle,
        terms: conocida.terms,
        issuer: conocida.issuer,
        lastFour: conocida.lastFour,
        isActive: false,
        issuerEntity: conocida.issuerEntity?.id ?? null,
      }),
    );
    this.store.tarjetasCrudas.update((tarjetas) => tarjetas.filter((item) => item.id !== tarjeta.id));
  }

  private recordarTarjeta(tarjeta: ApiCard): void {
    if (!tarjeta?.id) return;
    this.store.tarjetasCrudas.update((tarjetas) => [...tarjetas.filter((item) => item.id !== tarjeta.id), tarjeta]);
  }
}

/** Pata de ingreso del saldo de apertura creada por el backend. */
function pataDeApertura(movement: ApiMovement, accountId: string, name: string): Movement {
  return {
    id: movement.id,
    date: movement.date,
    description: movement.description ?? `Saldo de apertura · ${name}`,
    accountId,
    category: 'Apertura',
    kind: 'income',
    amount: parseMoney(movement.amount.base),
    status: 'confirmed',
  };
}
