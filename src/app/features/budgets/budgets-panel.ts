import { NgTemplateOutlet } from '@angular/common';
import { Component, input, TemplateRef } from '@angular/core';
import { FormField, FormRoot } from '@angular/forms/signals';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import { HlmInput } from '@spartan-ng/helm/input';
import { TARJETA_PLANA } from '@ui/tarjeta-plana';
import { BudgetsFachada } from './budgets-fachada';
import { FilaDePresupuesto } from '@shared/presupuestos';
import { TablaPaginadaDeCategoriasComponent } from '@features/preferences/componentes/seccion-de-categorias/tabla-paginada-de-categorias';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { CategoryIconComponent } from '@ui/category-icon';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { EmptyStateComponent } from '@ui/empty-state';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { MontoInputDirective } from '@ui/monto-input';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';

@Component({
  selector: 'fin-budgets-panel',
  imports: [
    NgTemplateOutlet,
    BarraDeAvanceComponent,
    CategoryIconComponent,
    ConfirmDialogComponent,
    EmptyStateComponent,
    FieldComponent,
    FormField,
    FormRoot,
    HlmAlertImports,
    HlmButton,
    HlmCard,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuTrigger,
    HlmInput,
    IconComponent,
    MontoInputDirective,
    ZonaDeCargaComponent,
    TablaPaginadaDeCategoriasComponent,
  ],
  host: {
    '[attr.data-ajuste-tableta]': "ajusteTabletaDeTabla() ? '' : null",
    '[attr.data-ajuste-ultra]': "ajusteUltrawideDeTabla() && filas().length > 6 ? '' : null",
  },
  templateUrl: './budgets-panel.html',
  styleUrl: './budgets-panel.css',
})
export class BudgetsPanelComponent extends BudgetsFachada {
  readonly acciones = input<TemplateRef<{ $implicit: unknown }> | null>(null);
  readonly plano = input(false);
  readonly tituloDeTabla = input<string | null>(null);
  readonly ajusteUltrawideDeTabla = input(false);
  readonly ajusteTabletaDeTabla = input(false);
  protected readonly idDeFila = (fila: FilaDePresupuesto) => fila.categoria.id;
  protected readonly tarjetaPlana = TARJETA_PLANA;
}
