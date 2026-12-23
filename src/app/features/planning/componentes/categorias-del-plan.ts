import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { ChartComponent, ChartThemeService, type ChartOption } from '@ui/chart';
import { UiSelectComponent } from '@ui/select';
import {
  cierreDelMes,
  contextoDelMes,
  escalaTemporalDelPlan,
  franjaDelMes,
  montoEnPunto,
  puntosDelTiempo,
} from '../dominio/escala-temporal-del-plan';
import { evolucionDeCategorias } from '../dominio/evolucion-de-categorias';
import type { MesDeLiquidez } from '../dominio/liquidez-del-plan';
import { PlanningFachada } from '../planning.fachada';

@Component({
  selector: 'fin-categorias-del-plan',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChartComponent, FormsModule, UiSelectComponent],
  host: { class: 'block min-w-0', 'data-slot': 'categorias-del-plan' },
  template: `
    <div class="grid min-w-0 gap-3" [class]="integradaEnTableta() ? 'py-1' : 'rounded-xl border p-4'">
      <div class="flex flex-wrap justify-between gap-3" [class]="integradaEnTableta() ? 'items-center' : 'items-start'">
        <div class="min-w-0">
          <h3 class="font-medium">{{ titulo() }}</h3>
          @if (categorias().length) {
            <p class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span class="inline-flex items-center gap-1.5">
                <span class="w-5 border-t-2 border-current" aria-hidden="true"></span>{{ etiquetaReal() }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="w-5 border-t-2 border-dashed border-current" aria-hidden="true"></span
                >{{ etiquetaProyectada() }}
              </span>
            </p>
          }
        </div>
        @if (categorias().length > 1) {
          <fin-select
            class="min-w-36 max-w-full"
            [options]="opciones()"
            [ngModel]="seleccion()"
            (ngModelChange)="seleccion.set($event)"
            [ariaLabel]="i18n.t('planning.tablet.budgets.category')"
          />
        }
      </div>
      @if (categorias().length && meses().length) {
        <fin-chart
          [option]="grafica()"
          [height]="310"
          [ariaLabel]="titulo()"
          [zoomTemporal]="true"
          [zoomObjetivo]="rangoDelMes()"
          [fechaDestacada]="fechaDestacada()"
        />
      } @else {
        <p class="text-sm text-muted-foreground">{{ i18n.t('planning.hub.noBudgets') }}</p>
      }
    </div>
  `,
})
export class CategoriasDelPlanComponent {
  readonly meses = input.required<readonly MesDeLiquidez[]>();
  readonly mesId = input('');
  readonly integradaEnTableta = input(false);
  protected readonly rangoDelMes = computed(() =>
    this.datos().meses.includes(this.mesId()) ? contextoDelMes(this.mesId()) : null,
  );
  protected readonly fechaDestacada = computed(() => (this.rangoDelMes() ? cierreDelMes(this.mesId()) : null));
  private readonly f = inject(PlanningFachada);
  private readonly tema = inject(ChartThemeService);
  protected readonly i18n = inject(I18nService);
  protected readonly titulo = computed(() => this.i18n.t('planning.sim.flow.gasto'));
  protected readonly etiquetaReal = computed(() => this.i18n.t('planning.hub.actual'));
  protected readonly etiquetaProyectada = computed(() => this.i18n.t('planning.hub.projection'));
  protected readonly categorias = computed(() =>
    this.f.presupuestos
      .filas()
      .filter((fila) => fila.limite !== null)
      .sort((a, b) => (b.limite ?? 0) - (a.limite ?? 0))
      .map((fila) => ({ id: fila.categoria.id, nombre: fila.categoria.name })),
  );
  protected readonly opciones = computed(() => [
    { value: '', label: this.i18n.t('movements.panel.topCategories') },
    ...this.categorias().map(({ id, nombre }) => ({ value: id, label: nombre })),
  ]);
  protected readonly seleccion = linkedSignal({
    source: this.categorias,
    computation: (categorias, anterior): string =>
      categorias.some((cat) => cat.id === anterior?.value) ? (anterior?.value ?? '') : '',
  });
  private readonly datos = computed(() =>
    evolucionDeCategorias(this.categorias(), this.f.movimientosMedidos(), this.meses(), this.f.hoy()),
  );
  protected readonly grafica = computed<ChartOption>(() => {
    const seleccion = this.seleccion();
    const locale = this.f.locale();
    const datos = this.datos();
    const indiceColor = new Map(datos.categorias.map(({ id }, i) => [id, i]));
    const visibles = seleccion ? datos.categorias.filter(({ id }) => id === seleccion) : datos.categorias.slice(0, 3);
    const p = this.tema.palette();
    const formatoMes = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
    const etiquetas = datos.meses.map((mes) => formatoMes.format(new Date(mes + '-01T12:00:00Z')));
    const lineas = visibles.flatMap(({ id, nombre, puntos }) =>
      (
        [
          ['registrado', this.etiquetaReal(), 'solid'],
          ['proyectado', this.etiquetaProyectada(), 'dashed'],
        ] as const
      )
        .filter(([clave]) => puntos.some((punto) => punto[clave] !== null))
        .map(([clave, etiqueta, tipo]) => {
          const color = p.categorical[(indiceColor.get(id) ?? 0) % p.categorical.length] ?? p.accent;
          return {
            type: 'line' as const,
            name: nombre + ' · ' + etiqueta,
            id: id + ':' + clave,
            data: puntos.map((punto) => punto[clave]),
            connectNulls: false,
            symbol: clave === 'registrado' ? 'circle' : 'emptyCircle',
            lineStyle: { color, type: tipo, width: 2 },
            itemStyle: { color },
          };
        }),
    );
    return {
      ...escalaTemporalDelPlan(datos.meses, locale, p.muted, p.surface),
      grid: { top: 52, left: 10, right: 18, bottom: 36, outerBoundsMode: 'same' },
      legend: { top: 0, type: 'scroll', textStyle: { color: p.text } },
      tooltip: {
        trigger: 'axis',
        renderMode: 'richText',
        valueFormatter: (valor: unknown) => {
          const monto = montoEnPunto(valor);
          return monto === null ? '-' : this.f.money(monto);
        },
      },
      yAxis: { type: 'value', axisLabel: { formatter: (valor: number) => this.f.compactMoney(valor) } },
      series: lineas.map((serie, i) => ({
        ...serie,
        ...(!i ? franjaDelMes(this.mesId(), p.accent) : {}),
        data: puntosDelTiempo(datos.meses, serie.data, this.mesId()),
      })),
      tablaAlternativa: {
        concepto: this.titulo(),
        locale,
        formato: (valor) => this.f.money(valor),
        filas: lineas.flatMap(({ name, data }) =>
          data.flatMap((valor, i) =>
            valor === null
              ? []
              : [
                  {
                    nombre: etiquetas[i] + ' · ' + name,
                    valor,
                  },
                ],
          ),
        ),
      },
    };
  });
}
