import { Injectable, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { parseMoney } from '@core/utils';
import { etiquetaDeInstrumento, fechaCorta } from '@shared/utils';

@Injectable({ providedIn: 'root' })
export class FormatoDeInversionFachada {
  private readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);

  instrumento(tipo: string): string {
    return etiquetaDeInstrumento(tipo, (clave) => this.i18n.t(clave));
  }

  fecha(iso: string): string {
    return fechaCorta(iso, this.store.preferences().locale);
  }

  dinero(monto: { amount: string; currency: string }): string {
    return this.store.money(parseMoney(monto), monto.currency);
  }

  moneda(valor: number, moneda: string): string {
    return this.store.money(valor, moneda);
  }
}
