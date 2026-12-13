import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { AvatarInicialesComponent } from '@ui/avatar';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';

const DEUDORES_POR_VARIANTE = { resumen: 5, tableta: 4 } as const;

@Component({
  selector: 'fin-resumen-deudores',
  imports: [AvatarInicialesComponent, HlmButton, HlmCard, IconComponent, RouterLink, SkeletonComponent],
  templateUrl: './resumen-deudores.html',
  host: {
    class: 'grid min-w-0',
    '[class.block]': "variante() === 'tableta'",
  },
})
export class ResumenDeudoresComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly deudores = this.f.deudores;
  readonly variante = input<'resumen' | 'tableta'>('resumen');

  protected readonly visibles = computed(() => this.deudores.lista().slice(0, DEUDORES_POR_VARIANTE[this.variante()]));
  protected readonly ocultos = computed(() =>
    Math.max(0, this.deudores.lista().length - DEUDORES_POR_VARIANTE[this.variante()]),
  );

  constructor() {
    this.deudores.solicitar();
  }
}
