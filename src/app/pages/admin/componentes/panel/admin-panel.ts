import { Component, input } from '@angular/core';

@Component({
  selector: 'app-admin-panel',
  host: {
    class:
      'flex min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card min-[600px]:max-[1279.98px]:border-0 min-[600px]:max-[1279.98px]:shadow-card max-[599.98px]:rounded-none max-[599.98px]:border-0 max-[599.98px]:bg-transparent',
  },
  template: `
    <header
      class="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border px-5 py-4 max-[599.98px]:border-b-0 max-[599.98px]:px-1 max-[599.98px]:pt-1 max-[599.98px]:pb-3"
      [class]="denseHeader() ? 'gap-1! px-3! py-1.5!' : ''"
    >
      <div
        class="min-w-0 max-[599.98px]:w-full"
        [class]="denseHeader() ? 'flex flex-wrap items-baseline gap-x-2 gap-y-0.5' : ''"
      >
        <h2 class="font-semibold compacto:sr-only" [class]="denseHeader() ? 'text-sm' : 'text-base'">{{ title() }}</h2>
        @if (subtitle()) {
          <p class="text-muted-foreground max-[599.98px]:line-clamp-2" [class]="denseHeader() ? 'text-xs' : 'text-sm'">
            {{ subtitle() }}
          </p>
        }
      </div>
      <div
        class="flex max-w-full flex-wrap items-center gap-2 max-[599.98px]:w-full max-[599.98px]:flex-col max-[599.98px]:items-stretch max-[599.98px]:[&_button]:min-h-11 max-[599.98px]:empty:hidden"
        [class.w-full]="fullWidthActions()"
      >
        <ng-content select="[panelActions]" />
      </div>
    </header>
    <ng-content />
  `,
})
export class AdminPanelComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly fullWidthActions = input(false);
  readonly denseHeader = input(false);
}
