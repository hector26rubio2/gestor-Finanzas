import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { FormField, FormRoot } from '@angular/forms/signals';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { type FilaDePresupuesto } from '@shared/presupuestos';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { CategoryIconComponent } from '@ui/category-icon';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { EmptyStateComponent } from '@ui/empty-state';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { MontoInputDirective } from '@ui/monto-input';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { PlanningFachada } from '../../planning.fachada';

@Component({
  selector: 'fin-presupuestos-del-plan',
  imports: [
    BarraDeAvanceComponent,
    CategoryIconComponent,
    CarruselPaginasComponent,
    PaginaDirective,
    ConfirmDialogComponent,
    EmptyStateComponent,
    FieldComponent,
    FormField,
    FormRoot,
    HlmAlertImports,
    HlmButton,
    HlmInput,
    IconComponent,
    MontoInputDirective,
    NgTemplateOutlet,
    ZonaDeCargaComponent,
  ],
  templateUrl: './presupuestos-del-plan.html',
  host: { class: 'block min-w-0', 'data-slot': 'presupuestos' },
})
export class PresupuestosDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly b = this.f.presupuestos;
  readonly variante = input<'tarjetas' | 'movil'>('tarjetas');
  readonly columnas = input(1);
  readonly orientacionTableta = input<'horizontal' | 'vertical' | null>(null);
  protected readonly paginasTableta = computed(() => {
    const filas = this.b.filas();
    return Array.from({ length: Math.ceil(filas.length / 2) }, (_, pagina) =>
      filas.slice(pagina * 2, (pagina + 1) * 2),
    );
  });
  protected readonly plantillaDeColumnas = computed(() => `repeat(${this.columnas()}, minmax(0, 1fr))`);
  protected readonly nivelTotal = this.f.nivelTotalDePresupuestos;
  protected readonly porcentajeTotal = this.f.porcentajeTotalDePresupuestos;

  protected fondoDe(fila: FilaDePresupuesto): string {
    return this.f.fondoDeCategoria(fila);
  }
}
