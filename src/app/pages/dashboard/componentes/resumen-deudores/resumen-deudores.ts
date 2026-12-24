import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';

const DEUDORES_VISIBLES = 4;

@Component({
  selector: 'fin-resumen-deudores',
  imports: [AvatarInicialesComponent, EncabezadoSeccionComponent, HlmButton, SkeletonComponent],
  templateUrl: './resumen-deudores.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenDeudoresComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly deudores = this.f.deudores;
  protected readonly visibles = computed(() => this.deudores.lista().slice(0, DEUDORES_VISIBLES));
  protected readonly ocultos = computed(() => Math.max(0, this.deudores.lista().length - DEUDORES_VISIBLES));

  constructor() {
    this.deudores.solicitar();
  }
}
