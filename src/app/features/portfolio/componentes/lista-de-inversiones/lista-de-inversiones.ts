import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import type { Investment } from '@core/state';
import { EmptyStateComponent } from '@ui/empty-state';
import { SearchFieldComponent } from '@ui/search-field';
import { IconComponent } from '@ui/icon';
import { presentacionDeInstrumento, variacionDeInversion } from '@shared/utils';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-lista',
  imports: [HlmTooltip, EmptyStateComponent, IconComponent, SearchFieldComponent],
  host: { class: 'grid min-w-0 gap-2', 'data-slot': 'lista-de-inversiones' },
  template: `
    <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.section.investments') }}</h2>
    @if (movil()) {
      <fin-search-field
        data-slot="buscar-inversion-movil"
        class="min-w-0 [&_input]:text-base"
        [(value)]="consulta"
        [placeholder]="fachada.i18n.t('table.search.placeholder')"
        [ariaLabel]="
          fachada.i18n.t('table.search.ariaLabel', { label: fachada.i18n.t('portfolio.section.investments') })
        "
      />
      @if (visibles().length) {
        <ul class="divide-y divide-border overflow-hidden rounded-card bg-card px-1 shadow-card">
          @for (inversion of visibles(); track inversion.id) {
            <li>
              <button
                [hlmTooltip]="inversion.name"
                type="button"
                data-slot="fila-de-inversion"
                class="flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start hover:bg-accent max-[360px]:gap-2 max-[360px]:px-2 max-[360px]:grid max-[360px]:grid-cols-[auto_minmax(0,1fr)_auto] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                [class.bg-accent]="inversion.id === seleccionadaId()"
                [attr.aria-current]="inversion.id === seleccionadaId() ? 'true' : null"
                (click)="elegir.emit(inversion)"
              >
                <span
                  class="grid size-10 shrink-0 place-items-center rounded-xl max-[360px]:size-8 max-[360px]:row-span-2"
                  [class]="instrumento(inversion).tinte"
                  data-slot="icono-de-instrumento"
                >
                  <fin-icon [name]="instrumento(inversion).icono" class="[--icon-size:20px]" />
                </span>
                <span class="grid min-w-0 flex-1">
                  <strong class="whitespace-normal [overflow-wrap:anywhere] text-sm">
                    {{ inversion.name }}
                  </strong>
                  <small class="whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">{{
                    fachada.instrumento(inversion.type) +
                      (inversion.isActive === false ? ' · ' + fachada.i18n.t('portfolio.archive.archived') : '')
                  }}</small>
                </span>
                <span
                  class="grid min-w-0 max-w-[45%] justify-items-end text-end [overflow-wrap:anywhere] max-[360px]:col-start-2 max-[360px]:max-w-none max-[360px]:justify-items-start max-[360px]:text-start"
                >
                  <strong class="text-sm tabular-nums">{{
                    fachada.dinero(inversion.value, inversion.currency)
                  }}</strong>
                  <small
                    class="inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums"
                    [class]="variacion(inversion).clase"
                  >
                    @if (variacion(inversion).icono; as icono) {
                      <fin-icon [name]="icono" class="[--icon-size:12px]" />
                    }
                    {{ fachada.rendimientoDe(inversion.value, inversion.cost) }}</small
                  >
                </span>
                <fin-icon
                  name="next"
                  class="shrink-0 text-muted-foreground [--icon-size:18px] max-[360px]:col-start-3 max-[360px]:row-start-1 max-[360px]:row-span-2"
                />
              </button>
            </li>
          }
        </ul>
      } @else {
        <div class="rounded-card bg-card shadow-card">
          <fin-empty
            icon="portfolio"
            [title]="fachada.i18n.t(consulta().trim() ? 'table.emptyFiltered' : 'portfolio.chart.empty')"
            [detail]="''"
          />
        </div>
      }
    } @else {
      <ul class="divide-y divide-border overflow-hidden rounded-card border border-border bg-card shadow-card">
        @for (inversion of fachada.inversiones(); track inversion.id) {
          <li>
            <button
              type="button"
              data-slot="fila-de-inversion"
              class="flex min-h-16 w-full items-center gap-3 px-3.5 py-2.5 text-start hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              [class.bg-accent]="inversion.id === seleccionadaId()"
              [attr.aria-current]="inversion.id === seleccionadaId() ? 'true' : null"
              (click)="elegir.emit(inversion)"
            >
              <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <fin-icon name="trendUp" class="[--icon-size:22px]" />
              </span>
              <span class="grid min-w-0 flex-1">
                <strong class="line-clamp-2 text-sm [overflow-wrap:anywhere]">{{ inversion.name }}</strong>
                <small class="whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">{{
                  fachada.instrumento(inversion.type)
                }}</small>
              </span>
              <span class="grid min-w-0 max-w-[45%] justify-items-end text-end [overflow-wrap:anywhere]">
                <strong class="text-sm tabular-nums">{{ fachada.dinero(inversion.value, inversion.currency) }}</strong>
                <small
                  class="text-xs font-semibold tabular-nums"
                  [class.text-success]="inversion.value > inversion.cost"
                  [class.text-destructive]="inversion.value < inversion.cost"
                  [class.text-muted-foreground]="inversion.value === inversion.cost"
                  >{{ fachada.rendimientoDe(inversion.value, inversion.cost) }}</small
                >
              </span>
              <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
            </button>
          </li>
        } @empty {
          <li class="p-4 text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.chart.empty') }}</li>
        }
      </ul>
    }
  `,
})
export class CarteraListaComponent {
  protected readonly fachada = inject(PortfolioFachada);
  readonly variante = input<'base' | 'movil'>('base');
  readonly seleccionadaId = input<string | null>(null);
  readonly elegir = output<Investment>();
  protected readonly movil = computed(() => this.variante() === 'movil');
  protected readonly consulta = signal('');
  protected readonly visibles = computed(() => {
    const normalizar = (texto: string) =>
      texto
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLocaleLowerCase()
        .trim();
    const termino = normalizar(this.consulta());
    return this.fachada.inversiones().filter((inversion) => !termino || normalizar(inversion.name).includes(termino));
  });

  protected instrumento(inversion: Investment) {
    return presentacionDeInstrumento(inversion.type);
  }

  protected variacion(inversion: Investment) {
    return variacionDeInversion(inversion.value, inversion.cost, inversion.sinValoracion);
  }
}
