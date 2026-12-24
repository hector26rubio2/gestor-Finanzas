import { Component, inject, signal } from '@angular/core';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-saldo',
  imports: [TarjetaDestacadaComponent],
  host: { class: 'grid min-w-0' },
  template: `
    <fin-tarjeta-destacada
      [etiqueta]="f.i18n.t('home.currentBalance')"
      [cifra]="f.dinero(f.disponible())"
      [(oculto)]="cifrasOcultas"
    >
      {{ f.i18n.t('home.currentBalanceScope') }}
    </fin-tarjeta-destacada>
  `,
})
export class InicioSaldoComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly cifrasOcultas = signal(false);
}
