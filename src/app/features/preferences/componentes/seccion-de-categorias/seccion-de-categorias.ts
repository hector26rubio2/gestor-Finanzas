import { BudgetsPanelComponent } from '@features/budgets/budgets-panel';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import { CategoryIconComponent } from '@ui/category-icon';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import type { ApiCategory } from '@core/api';
import { TablaPaginadaDeCategoriasComponent } from './tabla-paginada-de-categorias';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-seccion-de-categorias',
  imports: [
    BudgetsPanelComponent,
    CategoryIconComponent,
    EmptyStateComponent,
    HlmButton,
    HlmCard,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuTrigger,
    IconComponent,
    NgTemplateOutlet,
    SegmentedComponent,
    TablaPaginadaDeCategoriasComponent,
  ],
  templateUrl: './seccion-de-categorias.html',
  styleUrl: './seccion-de-categorias.css',
  host: {
    '[class]': "plano() ? 'flex min-w-0 flex-col gap-3' : 'block min-w-0'",
    '[attr.data-ajuste-tableta]': "ajusteTableta() ? '' : null",
    '[attr.data-ajuste-ultra]': "ajusteUltrawide() ? '' : null",
    '[attr.data-slot]': "plano() ? 'categorias-movil' : 'seccion-de-categorias'",
  },
})
export class SeccionDeCategoriasComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly plano = input(false);
  readonly ajusteUltrawide = input(false);
  readonly ajusteTableta = input(false);
  protected readonly ingresos = computed(() => this.fachada.categoriasActivas().filter(({ type }) => type === 1));
  protected readonly gastos = computed(() => this.fachada.categoriasActivas().filter(({ type }) => type === 2));
  protected readonly idDeCategoria = (categoria: ApiCategory) => categoria.id;
}
