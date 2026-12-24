import { Component, inject } from '@angular/core';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-resumen-cuentas',
  imports: [EncabezadoSeccionComponent, IconComponent],
  templateUrl: './resumen-cuentas.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenCuentasComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly c = this.f.cuentasYTarjetas;
}
