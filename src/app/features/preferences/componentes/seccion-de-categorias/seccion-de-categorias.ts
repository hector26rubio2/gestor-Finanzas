import { BudgetsPanelComponent } from '@features/budgets/budgets-panel';
import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import { CategoryIconComponent } from '@ui/category-icon';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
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
  ],
  templateUrl: './seccion-de-categorias.html',
  host: {
    '[class]': "plano() ? 'flex min-w-0 flex-col gap-3' : 'block min-w-0'",
    '[attr.data-slot]': "plano() ? 'categorias-movil' : 'seccion-de-categorias'",
  },
})
export class SeccionDeCategoriasComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly plano = input(false);
}
