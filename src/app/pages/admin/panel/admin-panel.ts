import { Component, input } from '@angular/core';

@Component({
  selector: 'app-admin-panel',
  host: {
    class:
      'flex min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card max-[599px]:rounded-none max-[599px]:border-0 max-[599px]:bg-transparent',
  },
  template: `
    <header
      class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border px-5 py-4 max-[599px]:border-b-0 max-[599px]:px-1 max-[599px]:pt-1 max-[599px]:pb-3"
    >
      <div class="min-w-0 max-[599px]:w-full">
        <h2 class="text-base font-semibold compacto:sr-only">{{ title() }}</h2>
        @if (subtitle()) {
          <p class="text-sm text-muted-foreground max-[599px]:line-clamp-2">{{ subtitle() }}</p>
        }
      </div>
      <div
        class="flex max-w-full flex-wrap items-center gap-2 max-[599px]:w-full max-[599px]:flex-col max-[599px]:items-stretch max-[599px]:[&_button]:min-h-11 max-[599px]:empty:hidden"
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
}
