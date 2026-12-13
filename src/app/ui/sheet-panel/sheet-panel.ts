import { HlmScrollAreaImports } from '@spartan-ng/helm/scroll-area';
import { NgScrollbar } from 'ngx-scrollbar';
import { Component, computed, inject, input, output } from '@angular/core';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { Pantalla } from '@ui/pantalla';

@Component({
  selector: 'fin-sheet-panel',
  imports: [HlmSheetImports, NgScrollbar, HlmScrollAreaImports],
  template: `
    <hlm-sheet [side]="lado()" [state]="open() ? 'open' : 'closed'" (stateChanged)="onStateChanged($event)">
      <hlm-sheet-content
        *hlmSheetPortal="let ctx"
        class="w-full gap-0 p-0 data-[side=bottom]:rounded-t-card"
        [style.height]="lado() === 'bottom' ? ALTO_DE_HOJA_INFERIOR : null"
        [class]="wide() ? 'data-[side=right]:sm:max-w-3xl' : 'data-[side=right]:sm:max-w-xl'"
      >
        <hlm-sheet-header class="border-b border-border pe-14">
          <h2 hlmSheetTitle>{{ title() }}</h2>
          @if (subtitle()) {
            <p hlmSheetDescription>{{ subtitle() }}</p>
          }
        </hlm-sheet-header>
        <ng-scrollbar hlm orientation="vertical" class="min-h-0 flex-1">
          <div
            class="flex min-w-0 flex-col gap-4 p-4 max-[599.98px]:px-4 max-[599.98px]:pb-[calc(6rem+env(safe-area-inset-bottom))] max-[599.98px]:[&_span]:max-w-full max-[599.98px]:[&_span]:whitespace-normal max-[599.98px]:[&_span]:[overflow-wrap:anywhere]"
          >
            <ng-content />
          </div>
        </ng-scrollbar>
        @if (footer()) {
          <hlm-sheet-footer
            class="flex-row flex-wrap justify-end border-t border-border compacto:pb-[calc(1rem+env(safe-area-inset-bottom))] compacto:[&_button]:min-h-11"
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
  protected readonly ALTO_DE_HOJA_INFERIOR = '90dvh';
  protected readonly lado = computed<'right' | 'bottom'>(() =>
    this.pantalla.tamano() === 'compacto' ? 'bottom' : 'right',
  );

  protected onStateChanged(state: 'open' | 'closed'): void {
    if (state === 'closed') this.closed.emit();
  }
}
