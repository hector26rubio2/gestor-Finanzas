import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmCard } from '@spartan-ng/helm/card';
import { I18nService } from '@core/i18n';
import { esGasto } from '@core/state';
import { SIN_DATO } from '@shared/utils';
import { ChartComponent } from '@ui/chart';
import { EmptyStateComponent } from '@ui/empty-state';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import type { SeleccionDeResumen } from '../detalle-de-reportes/trazabilidad-de-resumen';
import { type ClaveDeReporte, ReportsFachada } from '../../reports.fachada';

@Component({
  selector: 'fin-reporte',
  imports: [HlmTooltip, ChartComponent, EmptyStateComponent, HlmCard, HlmButton, SaldoNoConfirmadoComponent],
  templateUrl: './reporte.html',
  host: { class: 'block min-w-0', '[class.h-full]': "altura() === 'fill'", '[attr.data-reporte]': 'clave()' },
})
export class ReporteComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly sinDato = SIN_DATO;
  readonly clave = input.required<ClaveDeReporte>();
  readonly altura = input<number | 'fill'>(220);
  protected readonly alturaSecundaria = computed(() => {
    const altura = this.altura();
    return typeof altura === 'number' ? altura * 0.75 : 165;
  });
  readonly conTabla = input(false);
  readonly plano = input(false);
  readonly tituloEnControl = input(false);
  readonly movil = input(false);
  readonly trazable = input(false);
  readonly detalleElegido = output<SeleccionDeResumen>();

  readonly hallazgosAccionables = input(false);
  readonly comparacionSolicitada = output<void>();
  readonly calidadSolicitada = output<void>();

  protected readonly categoriaPrincipal = computed(() =>
    this.f.can(this.f.P.reportes.categorias.ver) ? this.f.reportCategories().find(({ value }) => value > 0) : undefined,
  );
  protected readonly categoriaQueMasSubio = computed(() => {
    if (!this.f.can(this.f.P.reportes.categorias.ver)) return null;
    const comparacion = this.f.comparacion();
    if (comparacion?.estado !== 'lista') return null;
    const categoria = comparacion.categorias.find(({ diferencia }) => diferencia > 0);
    return categoria ? { categoria, periodo: comparacion.periodo } : null;
  });
  protected readonly gastosSinCategoria = computed(() => {
    const etiqueta = this.i18n.t('movements.fallback.noCategory');
    return this.f.reportMovements().filter((m) => esGasto(m) && (!m.category || m.category === etiqueta)).length;
  });

  protected abrirHallazgoComparado(categoria: { nombre: string; id: string | null }): void {
    if (!this.f.can(this.f.P.movimientos.ver)) return;
    this.detalleElegido.emit({
      tipo: 'categoria',
      clave: categoria.nombre,
      etiqueta: categoria.nombre,
      idCategoria: categoria.id,
      comparar: true,
    });
  }

  private readonly formatosDeTendencia = computed(() => ({
    mes: new Intl.DateTimeFormat(this.f.locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    fecha: new Intl.DateTimeFormat(this.f.locale(), { dateStyle: 'medium', timeZone: 'UTC' }),
  }));

  protected mesDeTendencia(mes: string): string {
    return this.formatosDeTendencia().mes.format(new Date(mes + '-01T00:00:00Z'));
  }

  protected fechaDeTendencia(fecha: string): string {
    return this.formatosDeTendencia().fecha.format(new Date(fecha + 'T00:00:00Z'));
  }

  protected formatoDeVariacion(valor: number): string {
    return new Intl.NumberFormat(this.f.locale(), {
      style: 'percent',
      maximumFractionDigits: 1,
      signDisplay: 'exceptZero',
    }).format(valor / 100);
  }
  readonly controlesDeSerie = input(false);
  protected readonly seriesDeIngresosYGastos = ['income', 'expense'] as const;
  protected readonly seriesVisibles = signal({ income: true, expense: true });
  protected readonly opcionDeIngresos = computed(() => {
    const base = this.movil() ? this.f.incomeExpenseMovilOption() : this.f.incomeExpenseOption();
    if (!this.controlesDeSerie()) return base;
    const selected = Object.fromEntries(
      this.seriesDeIngresosYGastos.map((serie) => [
        this.i18n.t('reports.legend.' + serie),
        this.seriesVisibles()[serie],
      ]),
    );
    return {
      ...base,
      grid: { left: 8, right: 8, top: 12, bottom: 8, containLabel: true },
      legend: { show: false, selected },
    };
  });
  protected alternarSerie(serie: 'income' | 'expense'): void {
    this.seriesVisibles.update((visibles) =>
      visibles[serie] && !(visibles.income && visibles.expense) ? visibles : { ...visibles, [serie]: !visibles[serie] },
    );
  }
  protected seleccionar(etiqueta: string): void {
    if (!this.trazable() || !this.f.can(this.f.P.movimientos.ver)) return;
    if (this.clave() === 'categorias' || this.clave() === 'hallazgos') {
      if (this.f.reportCategories().some((c) => c.name === etiqueta)) {
        this.detalleElegido.emit({ tipo: 'categoria', clave: etiqueta, etiqueta });
      }
    } else if (this.clave() === 'ingresos' || this.clave() === 'tendencia') {
      const fila = this.f.reportSeries().find((p) => p.month === etiqueta || p.key === etiqueta);
      if (fila) this.detalleElegido.emit({ tipo: 'mes', clave: fila.key, etiqueta: fila.month });
    }
  }
}
