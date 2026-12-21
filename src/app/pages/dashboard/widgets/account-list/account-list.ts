import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmScrollAreaImports } from '@spartan-ng/helm/scroll-area';
import { NgScrollbar } from 'ngx-scrollbar';
import { Component, inject, input, output } from '@angular/core';
import { DashboardFachada } from '../../dashboard.fachada';

export interface AccountListItem {
  id: string;
  name: string;
  typeLabel: string;
  amount: number;
  currency: string;
  color?: string;
}

@Component({
  imports: [HlmTooltip, NgScrollbar, HlmScrollAreaImports, HlmButton],
  selector: 'fin-account-list',
  host: { class: 'flex min-h-0 flex-1' },
  templateUrl: './account-list.html',
})
export class AccountListComponent {
  private readonly f = inject(DashboardFachada);
  readonly items = input<readonly AccountListItem[]>([]);
  readonly selected = input('all');
  readonly emptyText = input('');
  readonly pick = output<string>();

  money(value: number, currency: string): string {
    return this.f.dinero(value, currency);
  }
}
