import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, effect, inject, output, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { IconComponent } from '@ui/icon';
import { MontoInputDirective } from '@ui/monto-input';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import { InspectorFachada } from './inspector.fachada';
import { precargaDeTasa, TasaDeCambio } from '@core/state/tasa-de-cambio';
import type { ApiExchangeRate } from '@core/api/exchange-rates.api';
import { EstadoDeTasaComponent } from '@shared/tasas';

@Component({
  selector: 'app-inspector-abono-tasa-origen',
  imports: [FormsModule, HlmInput, MontoInputDirective, EstadoDeTasaComponent],
  providers: [TasaDeCambio],
  host: { class: 'contents' },
  template: `
    <label class="grid gap-1.5 text-muted-foreground">
      {{
        f.i18n.t('workspace.cardPayment.rateLabel', {
          from: f.tarjeta.monedaDeOrigen(),
          base: f.tarjeta.monedaBaseDelAbono(),
        })
      }}
      <input
        hlmInput
        finMonto
        min="0"
        data-tour="abono-tasa-origen"
        [ngModel]="f.tarjeta.campoTasaDeOrigen().exchangeRate"
        (ngModelChange)="actualizarTasa($event)"
      />
    </label>
    <fin-estado-de-tasa
      [valor]="f.tarjeta.campoTasaDeOrigen().exchangeRate"
      [exacta]="f.tarjeta.campoTasaDeOrigen().exchangeRateExact"
      (corregida)="usarCorreccion($event)"
    />
    @if (!f.tarjeta.tasaDeOrigenValida()) {
      <p role="status">{{ f.i18n.t('form.movement.error.exchangeRatePositive') }}</p>
    }
  `,
})
export class InspectorAbonoTasaOrigenComponent {
  readonly f = inject(InspectorFachada);
  private readonly tasa = inject(TasaDeCambio);
  private readonly consultarTasa = effect(() => {
    const from = this.f.tarjeta.monedaDeOrigen();
    const to = this.f.tarjeta.monedaBaseDelAbono();
    const date = this.f.tarjeta.fechaDelAbono();
    untracked(() => {
      this.f.tarjeta.campoTasaDeOrigen.set({ exchangeRate: null });
      this.tasa.consultar(from !== to ? { from, to, date } : null);
    });
  });
  private readonly precargarTasa = effect(() => {
    const consulta = this.tasa.consulta();
    untracked(() => {
      const precarga = precargaDeTasa(this.f.tarjeta.campoTasaDeOrigen(), consulta);
      if (precarga) this.f.tarjeta.campoTasaDeOrigen.set(precarga);
    });
  });
  actualizarTasa(tasa: number | null): void {
    this.f.tarjeta.campoTasaDeOrigen.set({ exchangeRate: tasa, exchangeRatePrefilled: false });
  }
  usarCorreccion(tasa: ApiExchangeRate): void {
    this.f.tarjeta.campoTasaDeOrigen.set({ exchangeRate: Number(tasa.rate), exchangeRateExact: tasa.rate });
  }
}
@Component({
  selector: 'app-inspector-abono',
  imports: [
    HlmTooltip,
    FormsModule,
    HlmButton,
    HlmInput,
    IconComponent,
    MontoInputDirective,
    UiSelectOrCreateComponent,
    EstadoDeTasaComponent,
    InspectorAbonoTasaOrigenComponent,
  ],
  providers: [TasaDeCambio],
  host: { class: 'contents' },
  templateUrl: './inspector-abono.html',
})
export class InspectorAbonoComponent {
  readonly f = inject(InspectorFachada);
  readonly Math = Math;
  readonly volver = output<void>();
  private readonly tasa = inject(TasaDeCambio);
  private readonly consultarTasa = effect(() => {
    const from = this.f.tarjeta.monedaDelAbono();
    const to = this.f.tarjeta.monedaBaseDelAbono();
    const date = this.f.tarjeta.fechaDelAbono();
    untracked(() => {
      this.f.tarjeta.prepararTasaDeAbono();
      this.tasa.consultar(from !== to ? { from, to, date } : null);
    });
  });
  private readonly precargarTasa = effect(() => {
    const consulta = this.tasa.consulta();
    untracked(() => {
      const precarga = precargaDeTasa(this.f.tarjeta.campoTasaDeAbono(), consulta);
      if (precarga) this.f.tarjeta.campoTasaDeAbono.set(precarga);
    });
  });
  actualizarTasa(tasa: number | null): void {
    this.f.tarjeta.campoTasaDeAbono.set({ exchangeRate: tasa, exchangeRatePrefilled: false });
  }
  usarCorreccion(tasa: ApiExchangeRate): void {
    this.f.tarjeta.campoTasaDeAbono.set({ exchangeRate: Number(tasa.rate), exchangeRateExact: tasa.rate });
  }
}
