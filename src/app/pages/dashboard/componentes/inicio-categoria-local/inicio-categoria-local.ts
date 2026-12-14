import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { UiSelectComponent } from '@ui/select';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-categoria-local',
  imports: [FormsModule, HlmButton, IconComponent, UiSelectComponent],
  host: { class: 'flex min-w-0 flex-wrap items-center gap-2', 'data-slot': 'categoria-local' },
  template: `
    <fin-select
      class="min-w-40 flex-1"
      [ngModel]="f.localCategory()"
      (ngModelChange)="f.localCategory.set($event)"
      [options]="f.datos.localCategoryOptions()"
      [ariaLabel]="f.i18n.t('dashboard.category.explore.ariaLabel')"
    />
    <button
      hlmBtn
      variant="outline"
      type="button"
      class="min-h-11 whitespace-nowrap"
      (click)="f.datos.promoteCategory()"
      [disabled]="f.localCategory() === 'all' || f.localCategory() === f.globalCategory()"
    >
      <fin-icon name="check" /> {{ f.i18n.t('dashboard.category.applyAll') }}
    </button>
  `,
})
export class InicioCategoriaLocalComponent {
  readonly f = inject(DashboardFachada);
}
