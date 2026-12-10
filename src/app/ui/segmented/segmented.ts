import { Component, input, output } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { IconComponent, IconName } from '@ui/icon/icon';

export interface SegmentedOption {
  value: string;
  label: string;
  icon?: IconName;
}

@Component({
  selector: 'fin-segmented',
  imports: [HlmTabsImports, IconComponent],
  host: { class: 'block max-w-full' },
  template: `
    <hlm-tabs [tab]="value()" (tabActivated)="valueChange.emit($event)">
      <hlm-tabs-list
        class="grid h-auto min-h-11 w-full auto-cols-fr grid-flow-col"
        [class.min-[600px]:w-fit]="!anchoCompleto()"
        [class]="estilo() === 'acento' ? 'min-h-12 rounded-lg border border-border bg-card p-1' : ''"
        [attr.aria-label]="ariaLabel()"
      >
        @for (opcion of options(); track opcion.value) {
          <button
            [hlmTabsTrigger]="opcion.value"
            type="button"
            class="h-auto min-h-9 compacto:min-h-11 tactil:min-h-11 gap-2 px-3 py-1 text-center leading-tight font-semibold whitespace-normal min-[600px]:px-5"
            [class]="
              estilo() === 'acento'
                ? 'rounded-md data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none dark:data-active:bg-primary dark:data-active:text-primary-foreground'
                : ''
            "
          >
            @if (opcion.icon) {
              <fin-icon [name]="opcion.icon" />
            }
            {{ opcion.label }}
          </button>
        }
      </hlm-tabs-list>
      @for (opcion of options(); track opcion.value) {
        <div [hlmTabsContent]="opcion.value" class="hidden"></div>
      }
    </hlm-tabs>
  `,
})
export class SegmentedComponent {
  readonly value = input.required<string>();
  readonly options = input.required<readonly SegmentedOption[]>();
  readonly ariaLabel = input('');
  readonly anchoCompleto = input(false);
  readonly estilo = input<'neutro' | 'acento'>('neutro');
  readonly valueChange = output<string>();
}
