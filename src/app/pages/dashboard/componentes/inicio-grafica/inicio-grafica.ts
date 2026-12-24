import { Component, computed, inject, input } from '@angular/core';
import { ChartCardComponent, ChartComponent } from '@ui/chart';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';
import { CategoryListComponent } from '../../widgets/category-list/category-list';

const ALTO_SIN_DATOS = 120;
const ALTO_DEL_ENCABEZADO = { flujo: '5.125rem', tendencia: '4rem' } as const;

@Component({
  selector: 'fin-inicio-grafica',
  imports: [CategoryListComponent, ChartCardComponent, ChartComponent, SkeletonComponent],
  host: { class: 'block min-w-0', '[attr.data-visual]': 'visual()' },
  template: `
    @if (f.cargandoSinDatos()) {
      <fin-skeleton
        class="overflow-hidden rounded-card shadow-card"
        [tipo]="visual() === 'categorias' ? 'lista' : 'grafica'"
        [filas]="5"
        [style.height]="altoDelEsqueleto()"
      />
    } @else {
      @switch (visual()) {
        @case ('flujo') {
          <fin-chart-card
            [plana]="true"
            [title]="f.tituloDelFlujo()"
            [description]="f.i18n.t('summary.flow.description')"
            [option]="f.graficaDelFlujo()"
            [hasData]="f.flujoConDatos()"
            [empty]="f.i18n.t('summary.flow.empty')"
            [height]="f.flujoConDatos() ? alto() : altoSinDatos"
          />
        }
        @case ('tendencia') {
          <fin-chart-card
            [plana]="true"
            [title]="f.i18n.t('dashboard.widget.trend.title')"
            [option]="f.tendenciaOption()"
            [hasData]="f.tendenciaConDatos()"
            [empty]="f.i18n.t('dashboard.widget.trend.empty')"
            [height]="f.tendenciaConDatos() ? alto() : altoSinDatos"
          />
        }
        @case ('categorias') {
          <section class="grid min-w-0 content-start gap-2 rounded-card bg-card p-4 shadow-card" data-slot="categorias">
            <h2 class="text-base font-bold">{{ f.i18n.t('summary.categories.title') }}</h2>
            @if (f.categoryDistribution().length) {
              <fin-chart
                class="min-w-0"
                [option]="f.graficaDeCategorias()"
                [height]="170"
                [ariaLabel]="f.i18n.t('summary.categories.title')"
                (pick)="f.datos.alternarCategoria($event)"
              />
            }
            <fin-category-list
              [items]="f.categoryDistribution()"
              [selected]="f.globalCategory()"
              [emptyText]="f.i18n.t('dashboard.widget.categories.empty')"
              [ariaLabel]="f.i18n.t('dashboard.category.list.ariaLabel')"
              (pick)="f.datos.alternarCategoria($event)"
            />
          </section>
        }
      }
    }
  `,
})
export class InicioGraficaComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly altoSinDatos = ALTO_SIN_DATOS;
  readonly visual = input.required<'flujo' | 'categorias' | 'tendencia'>();
  readonly alto = input(220);
  protected readonly altoDelEsqueleto = computed(() => {
    const visual = this.visual();
    return visual === 'categorias' ? null : `calc(${this.alto()}px + ${ALTO_DEL_ENCABEZADO[visual]})`;
  });
}
