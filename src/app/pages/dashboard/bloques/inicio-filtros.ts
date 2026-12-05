import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { UiSelectComponent } from '@ui/select';
import { DashboardFachada } from '../dashboard-fachada';

@Component({
  selector: 'fin-inicio-filtros',
  imports: [FormsModule, HlmButton, IconComponent, UiSelectComponent],
  host: { 'data-slot': 'inicio-filtros', 'data-tour': 'dashboard-filtros' },
  template: `
    <label class="grid min-w-0 gap-1 text-xs font-semibold text-muted-foreground">
      <span [class.sr-only]="!conEtiquetas()">{{ f.i18n.t('dashboard.filters.account.label') }}</span>
      <fin-select
        [ngModel]="f.accountId()"
        (ngModelChange)="f.accountId.set($event)"
        [options]="f.datos.accountSelectOptions()"
        [ariaLabel]="f.i18n.t('dashboard.filters.account.ariaLabel')"
      />
    </label>
    <label class="grid min-w-0 gap-1 text-xs font-semibold text-muted-foreground">
      <span [class.sr-only]="!conEtiquetas()">{{ f.i18n.t('dashboard.filters.accountType.label') }}</span>
      <fin-select
        [ngModel]="f.accountType()"
        (ngModelChange)="f.datos.changeAccountType($event)"
        [options]="f.accountTypeOptions()"
        [ariaLabel]="f.i18n.t('dashboard.filters.accountType.ariaLabel')"
      />
    </label>
    <label class="grid min-w-0 gap-1 text-xs font-semibold text-muted-foreground">
      <span [class.sr-only]="!conEtiquetas()">{{ f.i18n.t('dashboard.filters.category.label') }}</span>
      <fin-select
        [ngModel]="f.globalCategory()"
        (ngModelChange)="f.globalCategory.set($event)"
        [options]="f.datos.categorySelectOptions()"
        [ariaLabel]="f.i18n.t('dashboard.filters.category.ariaLabel')"
      />
    </label>
    @if (f.datos.seleccionEtiqueta()) {
      <span
        class="inline-flex min-h-11 max-w-full items-center gap-1.5 self-end rounded-full border border-primary/40 bg-accent ps-3 pe-1 text-sm font-medium text-primary"
        data-testid="dashboard-selection-chip"
      >
        <fin-icon name="filter" /><span class="truncate">{{ f.datos.seleccionEtiqueta() }}</span>
        <button
          hlmBtn
          variant="ghost"
          size="icon-sm"
          type="button"
          class="size-11 rounded-full"
          [attr.aria-label]="f.i18n.t('filters.remove', { label: f.datos.seleccionEtiqueta() })"
          (click)="f.seleccion.set(null)"
        >
          <fin-icon name="close" />
        </button>
      </span>
    }
    @if (f.datos.hasFilters()) {
      <button hlmBtn variant="outline" type="button" class="min-h-11 self-end" (click)="f.datos.reset()">
        <fin-icon name="close" /> {{ f.i18n.t('dashboard.filters.clear') }}
      </button>
    }
  `,
})
export class InicioFiltrosComponent {
  readonly f = inject(DashboardFachada);
  readonly conEtiquetas = input(true);
}
