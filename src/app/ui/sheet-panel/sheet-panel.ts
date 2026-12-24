import { Component, computed, inject, input, output } from '@angular/core';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { Pantalla } from '@ui/pantalla';

@Component({
  selector: 'fin-sheet-panel',
  imports: [HlmSheetImports],
  template: `
    <hlm-sheet [side]="lado()" [state]="open() ? 'open' : 'closed'" (stateChanged)="onStateChanged($event)">
      <hlm-sheet-content
        *hlmSheetPortal="let ctx"
        class="w-full gap-0 p-0 bg-card"
        [style.max-height]="lado() === 'bottom' ? ALTO_MAXIMO_DE_HOJA : null"
        [class]="wide() ? 'data-[side=right]:sm:max-w-3xl' : 'data-[side=right]:sm:max-w-xl'"
      >
        <hlm-sheet-header class="px-6 pt-5 pb-3 pe-20 compacto:px-5 compacto:pt-2">
          <h2 hlmSheetTitle class="text-xl font-bold">{{ title() }}</h2>
          @if (subtitle()) {
            <p hlmSheetDescription>{{ subtitle() }}</p>
          }
        </hlm-sheet-header>
        <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
          <div
            class="flex min-w-0 flex-col gap-4 px-6 pt-1 pb-6 compacto:px-5 compacto:pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-[599.98px]:[&_span]:max-w-full max-[599.98px]:[&_span]:whitespace-normal max-[599.98px]:[&_span]:[overflow-wrap:anywhere]"
          >
            <ng-content />
          </div>
        </div>
        @if (footer()) {
          <hlm-sheet-footer
            class="flex-row flex-wrap gap-3 border-t border-border bg-card px-6 pt-4 pb-5 compacto:px-5 compacto:pb-[calc(1.25rem+env(safe-area-inset-bottom))] [&_button]:min-h-11 [&_button]:rounded-xl [&_button]:font-semibold [&>button:last-child]:flex-1"
          >
            <ng-content select="[sheetFooter]" />
          </hlm-sheet-footer>
        }
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class SheetPanelComponent {
  readonly open = input.required<boolean>();
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly footer = input(false);
  readonly wide = input(false);
  readonly closed = output<void>();
  private readonly pantalla = inject(Pantalla);
  protected readonly ALTO_MAXIMO_DE_HOJA = '90dvh';
  protected readonly lado = computed<'right' | 'bottom'>(() =>
    this.pantalla.tamano() === 'compacto' ? 'bottom' : 'right',
  );

  protected onStateChanged(state: 'open' | 'closed'): void {
    if (state === 'closed') this.closed.emit();
  }
}
