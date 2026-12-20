import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { ChartComponent, ChartThemeService, type ChartOption, type ChartPalette } from '@ui/chart';
import type { EventoDePuntualidad } from '../../dominio/matriz-puntualidad';

export type ModoDeGraficaDeDemora = 'recording' | 'occurrence';
export const LIMITE_DE_GRAFICA_DE_DEMORA = 8;
const MILISEGUNDOS_DEL_DIA = 86_400_000;

interface ParDeFechas {
  readonly id: string;
  readonly grupo: string;
  readonly fechaBase: string;
  readonly fechaMedida: string;
  readonly dias: number;
}

function diaCivil(fecha: string | null): number | null {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const instante = new Date(fecha + 'T00:00:00Z');
  return Number.isFinite(instante.valueOf()) && instante.toISOString().slice(0, 10) === fecha
    ? instante.valueOf() / MILISEGUNDOS_DEL_DIA
    : null;
}

export function paresParaGraficaDeDemora(
  eventos: readonly EventoDePuntualidad[],
  modo: ModoDeGraficaDeDemora = 'recording',
): readonly ParDeFechas[] {
  return eventos
    .flatMap((evento): ParDeFechas[] => {
      if (evento.estado !== 'medido' || evento.dias === null) return [];
      const fechaBase = modo === 'recording' ? evento.efectivo : evento.esperado;
      const fechaMedida = modo === 'recording' ? evento.registrado : evento.efectivo;
      const base = diaCivil(fechaBase);
      const medida = diaCivil(fechaMedida);
      // Un par exige fechas válidas y la demora firmada del mismo concepto, no sólo un rótulo coincidente.
      if (!fechaBase || !fechaMedida || base === null || medida === null || medida - base !== evento.dias) return [];
      return [{ id: evento.id, grupo: evento.grupo, fechaBase, fechaMedida, dias: evento.dias }];
    })
    .sort(
      (a, b) =>
        b.fechaBase.localeCompare(a.fechaBase) ||
        b.fechaMedida.localeCompare(a.fechaMedida) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, LIMITE_DE_GRAFICA_DE_DEMORA);
}

interface EtiquetasDeDemora {
  readonly base: string;
  readonly medida: string;
  readonly eje: string;
  readonly asunto: string;
}

function textoDelPunto(valor: string): string {
  return valor.replace(/[{}\r\n]/g, ' ');
}

export function opcionesDeGraficaDeDemora(
  pares: readonly ParDeFechas[],
  etiquetas: EtiquetasDeDemora,
  paleta: ChartPalette,
  locale: string,
): ChartOption {
  const filas = pares.map((_, i) => String(i));
  const dias = pares.map((par) => par.dias);
  const extremoIzquierdo = Math.min(0, ...dias);
  const extremoDerecho = Math.max(0, ...dias);
  const minimo = extremoIzquierdo < 0 ? extremoIzquierdo - 1 : extremoDerecho === 0 ? -1 : 0;
  const maximo = extremoDerecho + 1;
  const formato = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, signDisplay: 'exceptZero' });

  return {
    grid: { top: 8, left: 8, right: 22, bottom: 52, outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
    xAxis: {
      type: 'value',
      min: minimo,
      max: maximo,
      minInterval: 1,
      name: etiquetas.eje,
      nameLocation: 'middle',
      nameGap: 28,
      axisLabel: { color: paleta.muted, formatter: (valor: number) => formato.format(valor) },
      axisLine: { show: true, onZero: false, lineStyle: { color: paleta.muted } },
      splitLine: { lineStyle: { color: paleta.line } },
    },
    yAxis: {
      type: 'category',
      data: filas,
      inverse: true,
      axisLabel: {
        color: paleta.text,
        width: 130,
        overflow: 'truncate',
        formatter: (fila: string) => {
          const par = pares[Number(fila)];
          return par ? textoDelPunto(par.grupo) + ' · ' + par.fechaBase : '';
        },
      },
      axisTick: { show: false },
      axisLine: { show: false },
    },
    tooltip: {
      trigger: 'item',
      renderMode: 'richText',
      formatter: (p: { dataIndex: number }) => {
        const par = pares[p.dataIndex];
        if (!par) return '';
        return [
          textoDelPunto(par.grupo),
          etiquetas.base + ': ' + par.fechaBase,
          etiquetas.medida + ': ' + par.fechaMedida,
          etiquetas.eje + ': ' + formato.format(par.dias),
        ].join('\n');
      },
    },
    series: [
      ...pares.map((par, i) => ({
        type: 'line' as const,
        silent: true,
        animation: false,
        lineStyle: { color: paleta.muted, width: 2 },
        symbol: 'none',
        data: [
          [0, filas[i]],
          [par.dias, filas[i]],
        ],
      })),
      {
        type: 'scatter',
        name: etiquetas.base,
        symbol: 'circle',
        symbolSize: 16,
        itemStyle: { color: paleta.surface, borderColor: paleta.text, borderWidth: 2, opacity: 1 },
        data: filas.map((fila) => [0, fila]),
        z: 3,
      },
      {
        type: 'scatter',
        name: etiquetas.medida,
        symbol: 'diamond',
        symbolSize: 9,
        itemStyle: { color: paleta.accent, opacity: 1 },
        data: pares.map((par, i) => [par.dias, filas[i]]),
        z: 4,
      },
    ],
    tablaAlternativa: {
      concepto: etiquetas.asunto,
      filas: pares.map((par) => ({
        nombre:
          par.grupo + ' · ' + etiquetas.base + ': ' + par.fechaBase + ' · ' + etiquetas.medida + ': ' + par.fechaMedida,
        valor: par.dias,
      })),
      formato: formato.format,
      locale,
    },
  };
}

@Component({
  selector: 'fin-grafica-de-demora',
  imports: [ChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <div
      class="grid min-w-0 gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2 text-[var(--text)]"
      data-slot="puntualidad-dos-puntos"
    >
      <h3 class="m-0 text-sm font-semibold">{{ t('chartTitle') }}</h3>
      @if (pares().length) {
        <p class="m-0 text-xs text-[var(--muted)]">{{ t('chartLimit', { count: limite }) }}</p>
        <ul class="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs">
          <li><span aria-hidden="true">○</span> {{ etiquetas().base }}</li>
          <li><span aria-hidden="true">◆</span> {{ etiquetas().medida }}</li>
        </ul>
        <fin-chart
          [option]="opciones()"
          [height]="alto()"
          [ariaLabel]="t('chartTitle') + ': ' + etiquetas().eje"
          [tablaCompacta]="true"
        />
      } @else {
        <p role="status" class="m-0 text-sm text-[var(--muted)]">{{ t('chartEmpty') }}</p>
      }
    </div>
  `,
})
export class GraficaDeDemoraComponent {
  readonly eventos = input.required<readonly EventoDePuntualidad[]>();
  readonly modo = input<ModoDeGraficaDeDemora>('recording');
  private readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  private readonly tema = inject(ChartThemeService);
  protected readonly limite = LIMITE_DE_GRAFICA_DE_DEMORA;
  protected readonly pares = computed(() => paresParaGraficaDeDemora(this.eventos(), this.modo()));
  protected readonly alto = computed(() => 70 + this.pares().length * 29);
  protected readonly etiquetas = computed<EtiquetasDeDemora>(() => ({
    base: this.t(this.modo() === 'recording' ? 'accounting' : 'expected'),
    medida: this.t(this.modo() === 'recording' ? 'recorded' : 'effective'),
    eje: this.t('chartAxis'),
    asunto: this.t('subject'),
  }));
  protected readonly opciones = computed(() =>
    opcionesDeGraficaDeDemora(this.pares(), this.etiquetas(), this.tema.palette(), this.store.preferences().locale),
  );
  protected t(clave: string, parametros?: Record<string, string | number>): string {
    return this.i18n.t('reports.puntualidad.' + clave, parametros);
  }
}
