import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';

const ENTRADAS_POR_VARIANTE = { resumen: 6, tableta: 5 } as const;

@Component({
  selector: 'fin-resumen-agenda',
  imports: [HlmButton, HlmCard, IconComponent, RouterLink, SkeletonComponent],
  templateUrl: './resumen-agenda.html',
  host: {
    class: 'grid min-w-0',
    '[class.block]': "variante() === 'tableta'",
  },
})
export class ResumenAgendaComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly agenda = this.f.agenda;
  readonly variante = input<'resumen' | 'tableta'>('resumen');

  readonly plegable = input(false);
  protected readonly desplegada = signal(true);
  protected readonly mostrarContenido = computed(() => !this.plegable() || this.desplegada());
  protected readonly ampliada = signal(false);
  protected readonly visibles = computed(() =>
    this.ampliada() ? this.agenda.entradas() : this.agenda.entradas().slice(0, ENTRADAS_POR_VARIANTE[this.variante()]),
  );
  protected readonly ocultas = computed(() =>
    Math.max(0, this.agenda.entradas().length - ENTRADAS_POR_VARIANTE[this.variante()]),
  );

  constructor() {
    this.agenda.solicitar();
  }
}
