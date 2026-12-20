import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { BankCardComponent } from '@ui/bank-card';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { InspectorExtractoComponent } from './inspector-extracto';
import { InspectorExtractosRegistradosComponent } from './inspector-extractos-registrados';
import type { Account } from '@core/state';
import { InspectorFachada } from './inspector.fachada';
import { colorDeCuentaEnUltra } from '../../../features/accounts/dominio/apariencia-de-cuenta';

@Component({
  selector: 'app-inspector-ficha-cuenta',
  imports: [
    NgTemplateOutlet,
    BankCardComponent,
    InspectorExtractoComponent,
    InspectorExtractosRegistradosComponent,
    HlmButton,
    HlmPopoverImports,
  ],
  host: { class: 'contents' },
  templateUrl: './inspector-ficha-cuenta.html',
})
export class InspectorFichaCuentaComponent {
  readonly f = inject(InspectorFachada);
  readonly a = input.required<Account>();
  readonly distribucionUltra = input(false);
  readonly color = computed(() =>
    this.distribucionUltra()
      ? colorDeCuentaEnUltra(this.a())
      : (this.a().color ?? (this.f.esMovil() ? 'var(--hero-gradient)' : 'var(--accent)')),
  );
  readonly uso = computed(() => this.f.usoDeCuenta(this.a()));
}
