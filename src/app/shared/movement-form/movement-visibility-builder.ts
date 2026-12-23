import { Account } from '@core/modelo/view-model';

export type CounterpartyScope = 'person' | 'institution' | 'any';

export interface MovementFieldVisibility {
  readonly showAccount: boolean;
  readonly showBorrowedCardName: boolean;
  readonly showTargetAccount: boolean;
  readonly showCategory: boolean;
  readonly showAttribution: boolean;
  readonly counterparty: CounterpartyScope | null;
  readonly showRecurrence: boolean;
  readonly showInstallments: boolean;
  readonly installmentCurrentEditable: boolean;
  readonly showCurrency: boolean;
  readonly showPurchaseCurrency: boolean;
  readonly showLoanTerms: boolean;
  readonly showLoanProduct: boolean;
  readonly showCardMode: boolean;
}

export class MovementVisibilityBuilder {
  private result: MovementFieldVisibility = {
    showAccount: true,
    showBorrowedCardName: false,
    showTargetAccount: false,
    showCategory: false,
    showAttribution: false,
    counterparty: null,
    showRecurrence: false,
    showInstallments: false,
    installmentCurrentEditable: false,
    showCurrency: false,
    showPurchaseCurrency: false,
    showLoanTerms: false,
    showLoanProduct: false,
    showCardMode: false,
  };

  constructor(
    private readonly kind: string,
    private readonly account: Account | undefined,
    private readonly isEditing: boolean,
    private readonly operationType: string = 'normal',
    private readonly purchaseCurrency?: string,
    private readonly monedaBase: string = 'COP',
  ) {}

  private get isNormal(): boolean {
    return this.operationType === 'normal';
  }

  private get isCreditAccount(): boolean {
    return this.account?.type === 'credit';
  }

  withAccount(): this {
    const prestada = this.operationType === 'borrowedCard';
    return this.set({ showAccount: !prestada, showBorrowedCardName: prestada });
  }

  withTargetAccount(): this {
    return this.set({ showTargetAccount: this.operationType === 'transfer' || this.operationType === 'advance' });
  }

  withCategory(): this {
    return this.set({
      showCategory: !!this.kind,
    });
  }

  withAttribution(): this {
    return this.set({ showAttribution: this.isNormal && (this.kind === 'expense' || this.kind === 'income') });
  }

  withCounterparty(): this {
    const alcance: Record<string, CounterpartyScope> = {
      received: 'any',
      loan: 'person',
      credit: 'institution',
      borrowedCard: 'person',
    };
    return this.set({ counterparty: alcance[this.operationType] ?? null });
  }

  withRecurrence(): this {
    return this.set({ showRecurrence: this.isNormal && this.kind === 'expense' && !this.isEditing });
  }

  withInstallments(): this {
    const compraConTarjeta = this.isNormal && this.kind === 'expense' && this.isCreditAccount;
    const showInstallments = compraConTarjeta || this.operationType === 'advance';
    return this.set({ showInstallments, installmentCurrentEditable: compraConTarjeta && this.isEditing });
  }

  withCurrency(): this {
    if (this.operationType === 'transfer' || this.operationType === 'advance') {
      const moneda = this.purchaseCurrency ?? this.account?.currency;
      return this.set({
        showCurrency: !!this.account && !!moneda && moneda !== this.monedaBase,
        showPurchaseCurrency: this.operationType === 'advance' && !!this.account?.dualCurrency,
      });
    }
    if (['loan', 'credit', 'borrowedCard'].includes(this.operationType)) {
      return this.set({
        showCurrency: !!this.purchaseCurrency && this.purchaseCurrency !== this.monedaBase,
        showPurchaseCurrency:
          this.operationType === 'borrowedCard' ||
          !!this.account?.dualCurrency ||
          this.account?.currency === this.monedaBase,
      });
    }
    const compra = this.isNormal && this.kind === 'expense';
    const bimoneda = this.isCreditAccount && this.account?.dualCurrency === true;
    const enDolares = bimoneda ? this.purchaseCurrency === 'USD' : this.account?.currency === 'USD';
    return this.set({ showPurchaseCurrency: compra && bimoneda, showCurrency: compra && enDolares });
  }

  withLoan(): this {
    const esFinanciacion = ['loan', 'credit', 'borrowedCard'].includes(this.operationType);
    return this.set({
      showLoanTerms: esFinanciacion,
      showLoanProduct: this.operationType === 'credit',
      showCardMode: this.operationType === 'loan' && this.kind === 'expense' && this.isCreditAccount,
    });
  }

  withAll(): this {
    return this.withAccount()
      .withTargetAccount()
      .withCategory()
      .withAttribution()
      .withCounterparty()
      .withRecurrence()
      .withInstallments()
      .withCurrency()
      .withLoan();
  }

  build(): MovementFieldVisibility {
    return this.result;
  }

  private set(cambios: Partial<MovementFieldVisibility>): this {
    this.result = { ...this.result, ...cambios };
    return this;
  }
}
