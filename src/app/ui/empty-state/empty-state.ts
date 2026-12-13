import { Component, inject, input } from '@angular/core';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { I18nService } from '@core/i18n';
import { IconComponent, IconName } from '@ui/icon/icon';

@Component({
  selector: 'fin-empty',
  imports: [HlmEmptyImports, IconComponent],
  host: { class: 'block' },
  template: `
    <div
      hlmEmpty
      class="min-h-[180px] max-[599.98px]:min-h-0 max-[599.98px]:gap-2 max-[599.98px]:px-4"
      [class]="destacado() ? 'max-[599.98px]:py-14' : 'max-[599.98px]:py-6'"
    >
      <div hlmEmptyHeader>
        <div
          hlmEmptyMedia
          variant="icon"
          class="size-12 rounded-full bg-accent text-primary max-[599.98px]:mb-0"
          [class]="destacado() ? 'max-[599.98px]:size-16 max-[599.98px]:[--icon-size:28px]' : 'max-[599.98px]:size-10'"
        >
          <fin-icon [name]="icon()" />
        </div>
        <div hlmEmptyTitle class="max-[599.98px]:text-sm max-[599.98px]:font-semibold">{{ title() }}</div>
        <p hlmEmptyDescription class="max-[599.98px]:text-xs">{{ detail() }}</p>
      </div>
      <div hlmEmptyContent><ng-content /></div>
    </div>
  `,
})
export class EmptyStateComponent {
  readonly i18n = inject(I18nService);
  readonly icon = input<IconName>('dashboard');
  readonly title = input(this.i18n.t('emptyState.defaultTitle'));
  readonly destacado = input(false);
  readonly detail = input(this.i18n.t('emptyState.defaultDetail'));
}
