import { HlmInput } from '@spartan-ng/helm/input';
import { ChangeDetectorRef, Component, Input, OnInit, computed, effect, inject, input, untracked } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import type { ApiExchangeRate, ParDeTasa } from '@core/api/exchange-rates.api';
import { I18nService } from '@core/i18n';
import { DatosDelFormularioFachada } from '../datos-del-formulario.fachada';
import { precargaDeTasa, TasaDeCambio } from '@core/state/tasa-de-cambio';
import { EstadoDeTasaComponent } from '@shared/tasas';
import { MontoInputDirective } from '@ui/monto-input';
import { FieldComponent } from '@ui/field/field';

const MONEDA_ORIGINAL = 'USD';

@Component({
  selector: 'fin-movement-currency-fields',
  imports: [HlmInput, FormsModule, MontoInputDirective, FieldComponent, EstadoDeTasaComponent],
  providers: [TasaDeCambio],
  templateUrl: './currency-fields.html',
  host: { style: 'display: contents' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
})
export class MovementCurrencyFieldsComponent implements OnInit {
  @Input({ required: true }) model!: Record<string, any>;
  readonly fecha = input.required<string>();
  readonly monedaOriginal = input(MONEDA_ORIGINAL);
  readonly destino = input(false);
  readonly esBase = computed(() => this.monedaOriginal() === this.monedaBase());
  private ultimoPar: string | null = null;
  readonly i18n = inject(I18nService);
  private readonly datos = inject(DatosDelFormularioFachada);
  private readonly tasa = inject(TasaDeCambio);
  private readonly vista = inject(ChangeDetectorRef);
  readonly monedaBase = computed(() => this.datos.baseCurrency());
  readonly esTrm = computed(() => this.monedaBase() === 'COP' && this.monedaOriginal() === 'USD');

  ngOnInit() {
    if (this.model['originalCurrency'] && this.model['originalCurrency'] !== this.monedaOriginal()) {
      this.actualizarTasa(null);
      if (this.destino()) this.model['originalAmount'] = 0;
    }
    this.model['originalCurrency'] = this.monedaOriginal();
    if (this.model['exchangeRate'] && !this.model['exchangeRateDate']) this.model['exchangeRateDate'] = this.fecha();
  }

  private par(): ParDeTasa | null {
    const base = this.monedaBase();
    const fecha = this.fecha();
    const original = this.monedaOriginal();
    return fecha && base !== original ? { from: original, to: base, date: fecha } : null;
  }

  private readonly consultarTasa = effect(() => {
    const par = this.par();
    untracked(() => {
      const fecha = this.fecha();
      const clave = par ? `${par.from}/${par.to}` : null;
      if (this.model['originalCurrency'] && this.model['originalCurrency'] !== this.monedaOriginal()) {
        this.actualizarTasa(null);
        if (this.destino()) this.model['originalAmount'] = 0;
      }
      this.ultimoPar = clave;
      this.model['originalCurrency'] = this.monedaOriginal();
      if (this.model['exchangeRateDate'] && this.model['exchangeRateDate'] !== fecha) {
        this.actualizarTasa(null);
      }
      this.tasa.consultar(par);
    });
  });

  private readonly precargarTasa = effect(() => {
    const consulta = this.tasa.consulta();
    untracked(() => {
      const precarga = precargaDeTasa(
        {
          exchangeRate: this.model['exchangeRate'],
          exchangeRateExact: this.model['exchangeRateExact'],
          exchangeRatePrefilled: this.model['exchangeRatePrefilled'],
        },
        consulta,
      );
      if (!precarga) return;
      Object.assign(this.model, precarga, {
        exchangeRateDate: consulta.fase === 'lista' ? consulta.par.date : undefined,
      });
      this.actualizarEquivalente();
      this.vista.markForCheck();
    });
  });

  actualizarImporte(importe: number | null): void {
    this.model['originalAmount'] = importe;
    this.actualizarEquivalente();
  }

  private actualizarEquivalente(): void {
    const equivalente = Number(this.model['originalAmount']) * Number(this.model['exchangeRate']);
    this.model['amount'] = Number.isFinite(equivalente) && equivalente > 0 ? equivalente : 0;
  }

  actualizarTasa(tasa: number | null): void {
    Object.assign(this.model, {
      exchangeRate: tasa,
      exchangeRateExact: undefined,
      exchangeRatePrefilled: false,
      exchangeRateDate: tasa === null ? undefined : this.fecha(),
    });
    this.actualizarEquivalente();
    this.vista.markForCheck();
  }

  valorConvertido(): string | null {
    const importe = Number(this.model['originalAmount']);
    const tasa = Number(this.model['exchangeRate']);
    const total = importe * tasa;
    return importe > 0 && tasa > 0 && Number.isFinite(total) ? this.datos.money(total, this.monedaBase()) : null;
  }

  usarCorreccion(corregida: ApiExchangeRate): void {
    Object.assign(this.model, {
      exchangeRateExact: corregida.rate,
      exchangeRatePrefilled: false,
      exchangeRateDate: this.fecha(),
    });
  }
}
