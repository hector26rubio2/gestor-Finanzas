import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormField, FormRoot } from '@angular/forms/signals';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { type FilaDePresupuesto, estadoDelPresupuesto } from '@shared/presupuestos';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { CategoryIconComponent } from '@ui/category-icon';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { EmptyStateComponent } from '@ui/empty-state';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { MontoInputDirective } from '@ui/monto-input';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';

@Component({
  selector: 'fin-presupuestos-movil',
  imports: [
    BarraDeAvanceComponent,
    CategoryIconComponent,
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
  templateUrl: './presupuestos-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'presupuestos' },
})
export class PresupuestosMovilComponent {
  protected readonly b = inject(BudgetsFachada);
  protected readonly nivelTotal = computed(() => {
    const { limite, gastado } = this.b.resumen();
    return estadoDelPresupuesto(gastado, limite).nivel;
  });
  protected readonly porcentajeTotal = computed(() => {
    const { limite, gastado } = this.b.resumen();
    return limite > 0 ? Math.min(100, Math.round((gastado / limite) * 100)) : 0;
  });

  protected fondoDe(fila: FilaDePresupuesto): string {
    return `color-mix(in srgb, ${fila.categoria.color} 16%, var(--surface))`;
  }
}
