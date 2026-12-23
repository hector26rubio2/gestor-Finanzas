import { Component, input, output } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { IconComponent, IconName } from '@ui/icon/icon';

export interface SegmentedOption {
  value: string;
  label: string;
  tour?: string;
  icon?: IconName;
  insignia?: number;
}

@Component({
  selector: 'fin-segmented',
  imports: [HlmTabsImports, IconComponent],
  host: { class: 'block max-w-full' },
  template: `
    <hlm-tabs [tab]="value()" (tabActivated)="valueChange.emit($event)">
      <hlm-tabs-list
        class="grid h-auto w-full auto-cols-fr grid-flow-col overflow-x-auto overflow-y-hidden"
        [class]="
          estilo() === 'carpeta'
            ? 'gap-0 rounded-none border-0 bg-transparent p-0 shadow-none'
            : 'rounded-xl border border-border bg-card p-1'
        "
        [class.min-h-12]="!compacto() && estilo() !== 'carpeta'"
        [class.min-h-9]="compacto() && estilo() !== 'carpeta'"
        [class.min-[600px]:w-fit]="!anchoCompleto() && estilo() !== 'carpeta'"
        [attr.aria-label]="ariaLabel()"
      >
        @for (opcion of options(); track opcion.value) {
          <button
            [attr.data-tour]="opcion.tour ?? null"
            [hlmTabsTrigger]="opcion.value"
            type="button"
            class="group h-auto min-w-0 gap-2 text-center leading-tight font-semibold whitespace-nowrap"
            [class]="
              estilo() === 'carpeta'
                ? 'min-h-11 w-full justify-center rounded-t-lg rounded-b-none border border-border border-b-0 bg-muted px-3 py-1 text-muted-foreground shadow-none data-active:bg-card data-active:text-primary data-active:shadow-none dark:data-active:bg-card dark:data-active:text-primary focus-visible:ring-inset'
                : 'min-h-9 compacto:min-h-11 tactil:min-h-11 rounded-lg px-2 py-1 data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none dark:data-active:bg-primary dark:data-active:text-primary-foreground'
            "
            [class.min-[600px]:px-5]="!compacto() && estilo() !== 'carpeta'"
            [class.min-[600px]:px-2.5]="compacto() && estilo() !== 'carpeta'"
          >
            @if (opcion.icon) {
              <fin-icon [name]="opcion.icon" />
            }
            <span class="min-w-0">{{ opcion.label }}</span>
            @if (opcion.insignia) {
              <span
                data-slot="insignia"
                class="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs leading-none font-semibold text-primary-foreground tabular-nums group-data-active:bg-primary-foreground group-data-active:text-primary"
                >{{ opcion.insignia }}</span
              >
            }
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
  readonly compacto = input(false);
  readonly estilo = input<'neutro' | 'acento' | 'carpeta'>('neutro');
  readonly valueChange = output<string>();
}
