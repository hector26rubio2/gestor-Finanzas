import { Component, computed, inject, input, model } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon/icon';
import { Pantalla } from '@ui/pantalla';

@Component({
  selector: 'fin-hoja',
  imports: [HlmSheetImports, HlmButton, IconComponent],
  template: `
    <hlm-sheet
      [side]="lateral() ? 'right' : 'bottom'"
      [state]="abierta() ? 'open' : 'closed'"
      (stateChanged)="alCambiarEstado($event)"
    >
      <hlm-sheet-content
        *hlmSheetPortal="let ctx"
        [showCloseButton]="false"
        data-slot="hoja-contenido"
        [style.width]="lateral() ? 'min(30rem, 92vw)' : null"
        [class]="
          lateral()
            ? 'rounded-s-card border-s data-[side=right]:sm:max-w-none'
            : 'max-h-[90dvh] rounded-t-card border-t'
        "
        class="gap-0 border-border bg-card p-0 text-card-foreground"
      >
        <header
          role="presentation"
          class="flex shrink-0 justify-between gap-4 px-5 pb-3"
          [class]="lateral() ? 'items-start pt-5' : 'items-center pt-2'"
        >
          <div class="grid min-w-0 gap-0.5">
            <h2 hlmSheetTitle class="text-lg font-semibold">{{ titulo() }}</h2>
            @if (subtitulo()) {
              <p data-slot="hoja-subtitulo" class="text-sm text-muted-foreground">{{ subtitulo() }}</p>
            }
          </div>
          <button
            hlmBtn
            variant="ghost"
            size="icon-sm"
            type="button"
            hlmSheetClose
            data-slot="hoja-cerrar"
            class="size-11 rounded-lg"
            [attr.aria-label]="i18n.t('sheet.close')"
          >
            <fin-icon name="close" />
          </button>
        </header>
        <div
          data-slot="hoja-cuerpo"
          class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-5 pt-1 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <ng-content />
        </div>
        <div
          data-slot="hoja-pie"
          class="shrink-0 border-t border-border bg-card px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] empty:hidden"
        >
          <ng-content select="[hojaPie]" />
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class HojaComponent {
  protected readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  protected readonly lateral = computed(() => this.pantalla.dispositivo() === 'tableta');
  readonly abierta = model(false);
  readonly titulo = input('');
  readonly subtitulo = input('');

  protected alCambiarEstado(estado: 'open' | 'closed'): void {
    this.abierta.set(estado === 'open');
  }
}
