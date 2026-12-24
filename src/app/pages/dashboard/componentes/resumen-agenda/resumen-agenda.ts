import { Component, computed, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';

const ENTRADAS_VISIBLES = 5;

@Component({
  selector: 'fin-resumen-agenda',
  imports: [EncabezadoSeccionComponent, HlmButton, IconComponent, SkeletonComponent],
  templateUrl: './resumen-agenda.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenAgendaComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly agenda = this.f.agenda;
  protected readonly ampliada = signal(false);
  protected readonly visibles = computed(() =>
    this.ampliada() ? this.agenda.entradas() : this.agenda.entradas().slice(0, ENTRADAS_VISIBLES),
  );
  protected readonly ocultas = computed(() => Math.max(0, this.agenda.entradas().length - ENTRADAS_VISIBLES));

  constructor() {
    this.agenda.solicitar();
  }
}
