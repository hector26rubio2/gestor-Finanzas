import { Component, computed, inject, input, output } from '@angular/core';
import { HlmPaginationImports } from '@spartan-ng/helm/pagination';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon/icon';
import { I18nService } from '@core/i18n';

type Pagina = number | 'hueco';

const VECINAS = 1;

function paginasVisibles(actual: number, total: number): Pagina[] {
  const paginas = new Set([1, total]);
  for (let p = actual - VECINAS; p <= actual + VECINAS; p++) if (p >= 1 && p <= total) paginas.add(p);
  const ordenadas = [...paginas].sort((a, b) => a - b);
  return ordenadas.flatMap((p, i) => (i > 0 && p - ordenadas[i - 1] > 1 ? (['hueco', p] as Pagina[]) : [p]));
}

@Component({
  selector: 'fin-pager',
  imports: [HlmPaginationImports, HlmButton, IconComponent],
  host: { class: 'flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground' },
  template: `
    @if (compactoEnMovil() && pages() > 1) {
      <nav
        data-slot="pager-compacto"
        class="flex w-full items-center justify-between gap-2 min-[600px]:hidden"
        [attr.aria-label]="i18n.t('pager.ariaLabel')"
      >
        <button
          hlmBtn
          variant="outline"
          size="icon"
          class="size-11 min-h-11 min-w-11 rounded-lg"
          type="button"
          [attr.aria-label]="i18n.t('admin.roles.pager.previous')"
          [disabled]="page() <= 1"
          (click)="ir(page() - 1)"
        >
          <fin-icon name="previous" class="[--icon-size:20px]" />
        </button>
        <span class="text-sm font-medium text-foreground tabular-nums">{{
          i18n.t('admin.roles.pager.pageOfTotal', { page: page(), total: pages() })
        }}</span>
        <button
          hlmBtn
          variant="outline"
          size="icon"
          class="size-11 min-h-11 min-w-11 rounded-lg"
          type="button"
          [attr.aria-label]="i18n.t('admin.roles.pager.next')"
          [disabled]="page() >= pages()"
          (click)="ir(page() + 1)"
        >
          <fin-icon name="next" class="[--icon-size:20px]" />
        </button>
      </nav>
    }
    <span [class]="compactoEnMovil() && pages() > 1 ? 'max-[599.98px]:hidden' : ''">{{ summary() }}</span>
    @if (pages() > 1) {
      <nav
        hlmPagination
        class="mx-0 w-auto"
        [class]="compactoEnMovil() ? 'max-[599.98px]:hidden' : ''"
        [attr.aria-label]="i18n.t('pager.ariaLabel')"
      >
        <ul hlmPaginationContent>
          <li hlmPaginationItem>
            <button
              hlmBtn
              variant="ghost"
              size="icon"
              class="rounded-lg tactil:size-11 tactil:min-h-11 tactil:min-w-11 compacto:size-11 compacto:min-h-11 compacto:min-w-11"
              type="button"
              [attr.aria-label]="i18n.t('admin.roles.pager.previous')"
              [disabled]="page() <= 1"
              (click)="ir(page() - 1)"
            >
              <fin-icon name="previous" class="[--icon-size:20px]" />
            </button>
          </li>
          @for (item of visibles(); track $index) {
            <li hlmPaginationItem>
              @if (item === 'hueco') {
                <hlm-pagination-ellipsis />
              } @else {
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="rounded-lg tactil:size-11 tactil:min-h-11 tactil:min-w-11 compacto:size-11 compacto:min-h-11 compacto:min-w-11"
                  type="button"
                  [attr.aria-current]="item === page() ? 'page' : null"
                  (click)="ir(item)"
                >
                  {{ item }}
                </button>
              }
            </li>
          }
          <li hlmPaginationItem>
            <button
              hlmBtn
              variant="ghost"
              size="icon"
              class="rounded-lg tactil:size-11 tactil:min-h-11 tactil:min-w-11 compacto:size-11 compacto:min-h-11 compacto:min-w-11"
              type="button"
              [attr.aria-label]="i18n.t('admin.roles.pager.next')"
              [disabled]="page() >= pages()"
              (click)="ir(page() + 1)"
            >
              <fin-icon name="next" class="[--icon-size:20px]" />
            </button>
          </li>
        </ul>
      </nav>
    }
  `,
})
export class PagerComponent {
  readonly i18n = inject(I18nService);
  readonly page = input.required<number>();
  readonly size = input.required<number>();
  readonly total = input.required<number>();
  readonly summary = input('');
  readonly compactoEnMovil = input(false);
  readonly pageChange = output<number>();
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
  readonly visibles = computed(() => paginasVisibles(this.page(), this.pages()));

  ir(pagina: number): void {
    if (pagina >= 1 && pagina <= this.pages() && pagina !== this.page()) this.pageChange.emit(pagina);
  }
}
