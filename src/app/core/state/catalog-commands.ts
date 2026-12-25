import { Injectable } from '@angular/core';
import { baseCurrency } from '@core/utils/money';
import type { Account, Person, PersonKind } from '../modelo/view-model';
import type { CondicionesDeTarjeta } from './store';
import { AccountsCommands } from './accounts-commands';
import { type AparienciaDeCategoria, CategoriesCommands } from './categories-commands';
import { PeopleCommands } from './people-commands';
import { InvestmentsCommands } from './investments-commands';
import { RecurrenceCommands } from './recurrence-commands';

/**
 * Fachada de fachadas: cada grupo de comandos vive en su propio inyectable
 * (accounts-commands, categories-commands, people-commands, investments-commands,
 * recurrence-commands, todos con DI de constructor). Esta clase solo delega para
 * que los consumidores que inyectan `CatalogCommands` sigan funcionando igual.
 */
@Injectable({ providedIn: 'root' })
export class CatalogCommands {
  constructor(
    private readonly cuentas: AccountsCommands,
    private readonly categorias: CategoriesCommands,
    private readonly personas: PeopleCommands,
    private readonly inversiones: InvestmentsCommands,
    private readonly recurrencias: RecurrenceCommands,
  ) {}

  // Contrapartes y personas
  createCounterparty(
    name: string,
    kind: PersonKind = 'person',
    email?: string,
    relationship?: Person['relationship'],
  ): Promise<Person> {
    return this.personas.createCounterparty(name, kind, email, relationship);
  }
  createPerson(name: string, email?: string, relationship?: Person['relationship'], kind?: PersonKind) {
    return this.personas.createPerson(name, email, relationship, kind);
  }
  updatePerson(
    inicial: Person,
    changes: { name: string; email?: string; relationship?: Person['relationship']; kind?: PersonKind },
  ) {
    return this.personas.updatePerson(inicial, changes);
  }

  // Cuentas y tarjetas
  createAccount(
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
    return this.cuentas.createAccount(name, type, opening, currency, exchangeRate, credit, lastFour, issuerId, color);
  }
  updateAccount(account: Account, changes: Parameters<AccountsCommands['updateAccount']>[1]) {
    return this.cuentas.updateAccount(account, changes);
  }

  // Categorías
  createCategory(name: string, color: string, icon: string, kind: 'income' | 'expense' = 'expense') {
    return this.categorias.createCategory(name, color, icon, kind);
  }
  crearCategoriaParaLimite(name: string, color: string, icon: string) {
    return this.categorias.crear(name, color, icon, 'expense');
  }
  createCategoryInline(name: string, kind: 'income' | 'expense', apariencia?: AparienciaDeCategoria) {
    return this.categorias.createCategoryInline(name, kind, apariencia);
  }
  desactivarCategoria(id: string) {
    return this.categorias.desactivarCategoria(id);
  }
  updateCategory(id: string, changes: { name: string; color: string; icon: string }) {
    return this.categorias.updateCategory(id, changes);
  }

  // Inversiones
  createInvestment(...args: Parameters<InvestmentsCommands['createInvestment']>) {
    return this.inversiones.createInvestment(...args);
  }
  updateInvestment(id: string, changes: Parameters<InvestmentsCommands['updateInvestment']>[1]) {
    return this.inversiones.updateInvestment(id, changes);
  }
  registerInvestmentOperation(...args: Parameters<InvestmentsCommands['registerInvestmentOperation']>) {
    return this.inversiones.registerInvestmentOperation(...args);
  }
  addInvestmentValuation(...args: Parameters<InvestmentsCommands['addInvestmentValuation']>) {
    return this.inversiones.addInvestmentValuation(...args);
  }
  reverseInvestmentOperation(...args: Parameters<InvestmentsCommands['reverseInvestmentOperation']>) {
    return this.inversiones.reverseInvestmentOperation(...args);
  }
  voidInvestmentValuation(...args: Parameters<InvestmentsCommands['voidInvestmentValuation']>) {
    return this.inversiones.voidInvestmentValuation(...args);
  }
  investmentOperations(id: string) {
    return this.inversiones.investmentOperations(id);
  }
  investmentValuations(id: string) {
    return this.inversiones.investmentValuations(id);
  }

  // Recurrencias
  createRecurrence(name: string, amount: number, accountId: string, frequency: number, start: string) {
    return this.recurrencias.createRecurrence(name, amount, accountId, frequency, start);
  }
}
