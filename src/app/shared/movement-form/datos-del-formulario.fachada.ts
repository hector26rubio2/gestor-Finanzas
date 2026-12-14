import { Injectable, inject } from '@angular/core';
import { AppStore } from '@core/state/store';

@Injectable({ providedIn: 'root' })
export class DatosDelFormularioFachada {
  private readonly store = inject(AppStore);

  readonly categories = this.store.categories;
  readonly accounts = () => this.store.data().accounts;
  readonly people = () => this.store.data().people;
  readonly movements = () => this.store.data().movements;

  hoy(): string {
    return this.store.hoy();
  }

  baseCurrency(): string {
    return this.store.baseCurrency();
  }

  money(valor: number, moneda?: string): string {
    return this.store.money(valor, moneda);
  }

  account(id: string) {
    return this.store.account(id);
  }
}
