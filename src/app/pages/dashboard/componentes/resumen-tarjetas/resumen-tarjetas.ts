import { Component, computed, inject, input } from '@angular/core';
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
  styleUrl: './resumen-tarjetas.css',
  host: { class: 'grid min-w-0', '[class.resumen-tarjetas-compacto]': 'compacta()' },
})
export class ResumenTarjetasComponent {
  readonly compacta = input(false);

  protected readonly f = inject(DashboardFachada);
  protected readonly tarjetas = this.f.tarjetasPorPagar;

  protected readonly visibles = computed(() => {
    const filas = this.tarjetas.filas();
    return this.compacta() ? filas : filas.slice(0, TARJETAS_VISIBLES);
  });
  protected readonly ocultas = computed(() => Math.max(0, this.tarjetas.filas().length - TARJETAS_VISIBLES));
}
