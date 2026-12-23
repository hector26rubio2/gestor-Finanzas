import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, linkedSignal, signal, TemplateRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { CORTES_DE_PANTALLA } from '@ui/pantalla';
import { UiSelectComponent } from '@ui/select/select';

@Component({
  selector: 'fin-tabla-paginada-de-categorias',
  imports: [FormsModule, HlmButton, IconComponent, NgTemplateOutlet, UiSelectComponent],
  host: {
    class: 'block min-w-0 rounded-lg border border-border',
    '[attr.data-ajuste-tableta]': "ajusteTableta() ? '' : null",
    '[attr.data-ajuste-ultra]': "ajusteUltrawide() && filas().length > 6 ? '' : null",
  },
  styles: [
    `
      :host([data-ajuste-tableta]) {
        display: flex;
        min-height: 0;
        flex: 1 1 0;
        flex-direction: column;
        border: 0;
        border-radius: 0;
      }

      :host([data-ajuste-tableta]) [data-slot='scroll-categorias'] {
        min-height: 0;
        max-height: none;
        flex: 1 1 0;
        overscroll-behavior: contain;
        scrollbar-gutter: stable;
      }

      :host([data-ajuste-tableta]) td {
        padding-block: 0.375rem;
        padding-inline: 0.5rem;
      }

      @media (min-height: 720px) {
        :host([data-ajuste-ultra]) {
          display: flex;
          min-height: 0;
          flex: 1 1 0;
          flex-direction: column;
        }

        :host([data-ajuste-ultra]) [data-slot='scroll-categorias'] {
          min-height: 0;
          max-height: none;
          flex: 1 1 0;
          overscroll-behavior: contain;
          scrollbar-gutter: stable;
        }

        :host([data-ajuste-ultra]) td {
          padding-block: 0.25rem;
        }
      }
    `,
  ],

  template: `
    <div
      #contenido
      data-slot="scroll-categorias"
      role="region"
      tabindex="0"
      class="overflow-auto rounded-t-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      [class]="amplia() ? 'max-h-[min(65dvh,45rem)]' : 'max-h-[min(54dvh,36rem)]'"
      [attr.aria-label]="i18n.t('table.scrollRegion', { label: titulo() })"
    >
      <table class="w-full table-fixed">
        <caption class="sr-only">
          {{
            titulo()
          }}
        </caption>
        <tbody class="divide-y divide-border">
          @for (item of visibles(); track identificar()(item)) {
            <tr>
              <td class="min-w-0 px-3 py-2">
                <ng-container [ngTemplateOutlet]="fila()" [ngTemplateOutletContext]="{ $implicit: item }" />
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <footer
      class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground"
    >
      <span aria-live="polite">{{ i18n.t('table.showingRange', rango()) }}</span>
      <div class="flex min-w-0 flex-wrap items-center gap-2 max-[599.98px]:w-full max-[599.98px]:justify-between">
        <label class="flex items-center gap-2">
          <span>{{ i18n.t('table.rowsPerPage') }}</span>
          <fin-select
            class="w-20 max-[599.98px]:[&_[data-slot=select-trigger]]:min-h-11"
            [ariaLabel]="i18n.t('table.rowsPerPage.ariaLabel')"
            [options]="opciones"
            [ngModel]="'' + tamano()"
            (ngModelChange)="cambiarTamano($event, contenido)"
          />
        </label>
        <button
          hlmBtn
          variant="outline"
          size="icon-sm"
          type="button"
          class="max-[599.98px]:size-11"
          [attr.aria-label]="i18n.t('table.page.previous')"
          [disabled]="pagina() === 0"
          (click)="mover(-1, contenido)"
        >
          <fin-icon name="previous" />
        </button>
        <button
          hlmBtn
          variant="outline"
          size="icon-sm"
          type="button"
          class="max-[599.98px]:size-11"
          [attr.aria-label]="i18n.t('table.page.next')"
          [disabled]="pagina() >= paginas() - 1"
          (click)="mover(1, contenido)"
        >
          <fin-icon name="next" />
        </button>
      </div>
    </footer>
  `,
})
export class TablaPaginadaDeCategoriasComponent<T> {
  protected readonly i18n = inject(I18nService);
  readonly titulo = input.required<string>();
  readonly filas = input.required<readonly T[]>();
  readonly fila = input.required<TemplateRef<{ $implicit: T }>>();
  readonly identificar = input.required<(fila: T) => string>();
  readonly aprovecharAlturaUltrawide = input(false);
  readonly ajusteUltrawide = input(false);
  readonly ajusteTableta = input(false);
  private readonly ultrawideAlto = signal(false);
  protected readonly amplia = computed(() => this.aprovecharAlturaUltrawide() && this.ultrawideAlto());
  private readonly tamanos = [6, 12, 24] as const;
  protected readonly opciones = this.tamanos.map((tamano) => ({ value: String(tamano), label: String(tamano) }));
  private readonly tamanoElegido = signal<number | null>(null);
  protected readonly tamano = computed(() => this.tamanoElegido() ?? (this.amplia() ? 12 : 6));
  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.filas().length / this.tamano())));
  protected readonly pagina = linkedSignal<number, number>({
    source: this.paginas,
    computation: (paginas, anterior) => Math.min(anterior?.value ?? 0, paginas - 1),
  });
  protected readonly visibles = computed(() => {
    const desde = this.pagina() * this.tamano();
    return this.filas().slice(desde, desde + this.tamano());
  });
  protected readonly rango = computed(() => {
    const total = this.filas().length;
    const desde = this.pagina() * this.tamano();
    return { from: total ? desde + 1 : 0, to: Math.min(desde + this.tamano(), total), total };
  });

  constructor() {
    const vista = inject(DOCUMENT).defaultView;
    if (typeof vista?.matchMedia !== 'function') return;
    const consulta = vista.matchMedia(
      '(min-width: ' + CORTES_DE_PANTALLA.ultra + 'px) and (min-aspect-ratio: 2/1) and (min-height: 900px)',
    );
    const actualizar = () => this.ultrawideAlto.set(consulta.matches);
    actualizar();
    consulta.addEventListener('change', actualizar);
    inject(DestroyRef).onDestroy(() => consulta.removeEventListener('change', actualizar));
  }

  protected cambiarTamano(tamano: string, contenido: HTMLElement): void {
    const opcion = this.tamanos.find((valor) => String(valor) === tamano);
    if (opcion === undefined || opcion === this.tamano()) return;
    this.tamanoElegido.set(opcion);
    this.pagina.set(0);
    contenido.scrollTop = 0;
  }

  protected mover(direccion: -1 | 1, contenido: HTMLElement): void {
    this.pagina.update((pagina) => Math.min(Math.max(0, pagina + direccion), this.paginas() - 1));
    contenido.scrollTop = 0;
  }
}
