import { Component, inject, input, output } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { I18nService } from '@core/i18n';

@Component({
  selector: 'app-admin-fila-interruptor',
  imports: [HlmBadge, HlmSwitch],
  host: { class: 'flex min-h-11 min-w-0 items-center justify-between gap-3 py-1', 'data-slot': 'fila-interruptor' },
  template: `
    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="flex flex-wrap items-center gap-2 text-sm font-semibold [overflow-wrap:anywhere]">
        {{ label() }}
        @if (changed()) {
          <span hlmBadge variant="secondary">{{ i18n.t('admin.common.unsaved') }}</span>
        }
      </span>
      @if (description()) {
        <small class="line-clamp-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">{{ description() }}</small>
      }
    </span>
    <hlm-switch
      [checked]="checked()"
      [disabled]="disabled()"
      [aria-label]="label()"
      (checkedChange)="toggled.emit($event)"
    />
  `,
})
export class AdminFilaInterruptorComponent {
  readonly i18n = inject(I18nService);
  readonly label = input.required<string>();
  readonly description = input('');
  readonly checked = input.required<boolean>();
  readonly disabled = input(false);
  readonly changed = input(false);
  readonly toggled = output<boolean>();
}
