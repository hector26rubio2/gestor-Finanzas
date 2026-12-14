import { NgScrollbar } from 'ngx-scrollbar';
import { HlmScrollAreaImports } from '@spartan-ng/helm/scroll-area';
import { Component, inject, input, output } from '@angular/core';
import { DashboardFachada } from '../../dashboard.fachada';
import { GraficaFantasmaComponent } from '@ui/chart';

export interface CategoryListItem {
  name: string;
  value: number;
  percent: number;
  color: string;
}

@Component({
  imports: [NgScrollbar, HlmScrollAreaImports, GraficaFantasmaComponent],
  selector: 'fin-category-list',
  host: { class: 'flex min-h-0 min-w-0 flex-1' },
  templateUrl: './category-list.html',
})
export class CategoryListComponent {
  private readonly f = inject(DashboardFachada);
  readonly items = input<readonly CategoryListItem[]>([]);
  readonly selected = input('all');
  readonly emptyText = input('');
  readonly ariaLabel = input('');
  readonly pick = output<string>();

  money(value: number): string {
    return this.f.dinero(value);
  }
}
