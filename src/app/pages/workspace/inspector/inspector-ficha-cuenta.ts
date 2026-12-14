import { Component, inject, input } from '@angular/core';
import { BankCardComponent } from '@ui/bank-card';
import { InspectorExtractoComponent } from './inspector-extracto';
import type { Account } from '@core/state';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-ficha-cuenta',
  imports: [BankCardComponent, InspectorExtractoComponent],
  host: { class: 'contents' },
  templateUrl: './inspector-ficha-cuenta.html',
})
export class InspectorFichaCuentaComponent {
  readonly f = inject(InspectorFachada);
  readonly a = input.required<Account>();
}
