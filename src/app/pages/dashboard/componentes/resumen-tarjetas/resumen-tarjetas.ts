import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

const TARJETAS_VISIBLES = 5;

@Component({
  selector: 'fin-resumen-tarjetas',
  imports: [HlmButton, HlmCard, IconComponent, RouterLink, SaldoNoConfirmadoComponent],
  templateUrl: './resumen-tarjetas.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenTarjetasComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly tarjetas = this.f.tarjetasPorPagar;

  protected readonly visibles = computed(() => this.tarjetas.filas().slice(0, TARJETAS_VISIBLES));
  protected readonly ocultas = computed(() => Math.max(0, this.tarjetas.filas().length - TARJETAS_VISIBLES));
}
