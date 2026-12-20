import { Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { ChartComponent, ChartThemeService, type ChartOption } from '@ui/chart';
import { agruparPuntualidad, BANDAS_DE_PUNTUALIDAD, type EventoDePuntualidad } from '../../dominio/matriz-puntualidad';

const MAXIMO_DE_GRUPOS = 12;

@Component({
  selector: 'fin-grafica-de-puntualidad',
  imports: [ChartComponent],
  host: { class: 'block min-w-0' },
  template: `
    <fin-chart
      [option]="opcion()"
      [ariaLabel]="t('table')"
      [style.height.px]="alto()"
      class="block min-w-0"
      data-slot="puntualidad-mapa-de-calor"
    />
    @if (grupos().length > visibles().length) {
      <p class="text-xs text-muted-foreground">{{ visibles().length }} / {{ grupos().length }} · {{ t('subject') }}</p>
    }
  `,
})
export class GraficaDePuntualidadComponent {
  readonly eventos = input.required<readonly EventoDePuntualidad[]>();
  readonly claveDeImporte = input('amount');
  private readonly tema = inject(ChartThemeService);
  private readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  protected readonly grupos = computed(() => agruparPuntualidad(this.eventos()));
  protected readonly visibles = computed(() => this.grupos().slice(0, MAXIMO_DE_GRUPOS));
  protected readonly alto = computed(() => Math.max(165, 70 + this.visibles().length * 26));

  protected readonly opcion = computed<ChartOption>(() => {
    const paleta = this.tema.palette();
    const grupos = this.visibles();
    const etiquetas = BANDAS_DE_PUNTUALIDAD.map((banda) => this.t(banda));
    const celdas = grupos.flatMap((grupo, y) =>
      BANDAS_DE_PUNTUALIDAD.flatMap((banda, x) => {
        const cantidad = grupo.bandas[banda].length;
        return cantidad ? [[x, y, cantidad]] : [];
      }),
    );
    return {
      grid: { top: 8, bottom: 14, left: 12, right: 12, containLabel: true },
      xAxis: {
        type: 'category',
        data: etiquetas,
        axisLabel: { interval: 0, color: paleta.muted, width: 95, overflow: 'truncate' },
        splitArea: { show: true },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: grupos.map((grupo) => grupo.nombre),
        axisLabel: { interval: 0, color: paleta.muted, width: 128, overflow: 'truncate' },
      },
      // Use gentle tints and a number in each cell: color is not the sole encoding.
      visualMap: {
        show: false,
        min: 1,
        max: Math.max(2, ...celdas.map((celda) => celda[2])),
        dimension: 2,
        inRange: { color: [paleta.accent], colorAlpha: [0.16, 0.4] },
      },
      tooltip: {
        renderMode: 'richText',
        formatter: (param: unknown) => {
          const { value } = param as { value: [number, number, number] };
          const [x, y, cantidad] = value;
          const grupo = grupos[y];
          const banda = BANDAS_DE_PUNTUALIDAD[x];
          if (!grupo || !banda) return '';
          const moneda = new Map<string, number>();
          for (const evento of grupo.bandas[banda]) {
            if (!evento.moneda || evento.pendiente == null || !Number.isFinite(evento.pendiente)) continue;
            moneda.set(evento.moneda, (moneda.get(evento.moneda) ?? 0) + evento.pendiente);
          }
          const importes = [...moneda].map(([divisa, valor]) => {
            try {
              return new Intl.NumberFormat(this.store.preferences().locale, {
                style: 'currency',
                currency: divisa,
              }).format(valor);
            } catch {
              return divisa + ' ' + valor;
            }
          });
          return [
            grupo.nombre,
            etiquetas[x] + ': ' + cantidad,
            ...(importes.length ? [this.t(this.claveDeImporte()) + ': ' + importes.join(' / ')] : []),
          ]
            .map((texto) => texto.replace(/[{}]/g, ''))
            .join('\n');
        },
      },
      series: [
        {
          type: 'heatmap',
          data: celdas,
          label: { show: true, color: paleta.text },
          itemStyle: { borderColor: paleta.surface, borderWidth: 2, borderRadius: 3 },
        },
      ],
    };
  });

  protected t(clave: string): string {
    return this.i18n.t('reports.puntualidad.' + clave);
  }
}
