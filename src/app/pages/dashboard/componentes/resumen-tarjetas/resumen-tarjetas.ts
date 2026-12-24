import { Component, computed, inject } from '@angular/core';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

const TARJETAS_VISIBLES = 4;

@Component({
  selector: 'fin-resumen-tarjetas',
  imports: [BarraDeAvanceComponent, EncabezadoSeccionComponent, IconComponent, SaldoNoConfirmadoComponent],
  templateUrl: './resumen-tarjetas.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenTarjetasComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly tarjetas = this.f.tarjetasPorPagar;
  protected readonly visibles = computed(() => this.tarjetas.filas().slice(0, TARJETAS_VISIBLES));
  protected readonly ocultas = computed(() => Math.max(0, this.tarjetas.filas().length - TARJETAS_VISIBLES));
}
