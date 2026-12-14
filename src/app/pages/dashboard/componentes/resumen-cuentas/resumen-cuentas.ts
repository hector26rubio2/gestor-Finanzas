import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmCard } from '@spartan-ng/helm/card';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-resumen-cuentas',
  imports: [HlmCard, IconComponent, RouterLink],
  templateUrl: './resumen-cuentas.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenCuentasComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly c = this.f.cuentasYTarjetas;
}
