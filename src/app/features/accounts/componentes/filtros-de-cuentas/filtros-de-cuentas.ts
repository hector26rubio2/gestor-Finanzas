import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { SearchFieldComponent } from '@ui/search-field';
import { UiSelectComponent } from '@ui/select';
import { AccountsFachada } from '../../accounts.fachada';

@Component({
  selector: 'fin-cuentas-filtros',
  imports: [FormsModule, SearchFieldComponent, UiSelectComponent],
  host: {
    'data-slot': 'filtros-de-cuentas',
    class:
      'flex min-w-0 flex-wrap items-center gap-2 rounded-card border border-border bg-card px-3 py-2.5 shadow-card',
    role: 'search',
    '[attr.aria-label]': 'i18n.t("accounts.filters.ariaLabel")',
  },
  template: `
    <fin-search-field
      class="w-full max-w-xs min-w-48 flex-1"
      [value]="fachada.accountQuery()"
      (valueChange)="fachada.setAccountQuery($event)"
      [placeholder]="i18n.t('accounts.filters.search.placeholder')"
      [ariaLabel]="i18n.t('accounts.filters.search.label')"
    />
    <fin-select
      class="w-48"
      [ngModel]="fachada.accountType()"
      (ngModelChange)="fachada.setAccountType($event)"
      [options]="fachada.book.accountTypeOptions()"
      [ariaLabel]="i18n.t('accounts.filters.type.label')"
    />
    <span class="ms-auto text-xs whitespace-nowrap text-muted-foreground" role="status">{{
      i18n.t('accounts.filters.resultsCount', { count: fachada.filteredAccounts().length })
    }}</span>
  `,
})
export class FiltrosDeCuentasComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
}
