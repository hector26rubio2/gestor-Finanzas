import { Component, computed, inject, input } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { P } from '@core/modelo';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../dashboard.fachada';
import type { DatosDelTablero } from '../dominio/dashboard-datos';
import { gastoInusual, variacionPorcentual } from '../dominio/resumen-calculos';

interface FilaDeVariacion {
  readonly clave: string;
  readonly etiqueta: string;
  readonly contraPeriodo: number | null;
  readonly contraAnio: number | null;
  readonly subirEsBueno: boolean;
}

@Component({
  selector: 'fin-comparativos',
  imports: [HlmCard, IconComponent],
  templateUrl: './comparativos.html',
  host: { class: 'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-4' },
})
export class ComparativosComponent {
  readonly datos = input.required<DatosDelTablero>();

  private readonly f = inject(DashboardFachada);
  protected readonly i18n = this.f.i18n;

  readonly verMovimientos = computed(() => this.f.permite(P.dashboard.tabla.ver));

  readonly variaciones = computed<readonly FilaDeVariacion[]>(() => {
    const datos = this.datos();
    const historial = datos.historial();
    const previo = historial.length > 1 ? historial[historial.length - 2] : null;
    const anio = datos.historialAnual()[0] ?? null;
    const filas: FilaDeVariacion[] = [];
    const agregar = (
      clave: string,
      actual: number,
      base: (punto: NonNullable<typeof previo>) => number,
      subir: boolean,
    ) =>
      filas.push({
        clave,
        etiqueta: this.i18n.t(`summary.kpi.${clave}`),
        contraPeriodo: variacionPorcentual(actual, previo ? base(previo) : null),
        contraAnio: variacionPorcentual(actual, anio ? base(anio) : null),
        subirEsBueno: subir,
      });
    if (this.f.permite(P.dashboard.kpi.ingresos)) agregar('income', datos.income(), (punto) => punto.income, true);
    if (this.f.permite(P.dashboard.kpi.gastos)) agregar('expense', datos.expense(), (punto) => punto.expense, false);
    if (this.f.permite(P.dashboard.kpi.balance)) agregar('net', datos.net(), (punto) => punto.net, true);
    return filas;
  });

  readonly inusual = computed(() => gastoInusual(this.datos().movements()));

  dinero(valor: number): string {
    return this.f.dinero(valor);
  }

  porcentajeConSigno(valor: number | null): string {
    if (valor === null) return this.i18n.t('summary.variation.none');
    const redondeado = Math.abs(valor) >= 10 ? Math.round(valor) : Math.round(valor * 10) / 10;
    return `${redondeado > 0 ? '+' : ''}${redondeado} %`;
  }

  claseDeVariacion(valor: number | null, subirEsBueno: boolean): string {
    if (valor === null || Math.round(valor * 10) === 0) return 'text-muted-foreground';
    return valor > 0 === subirEsBueno ? 'text-success' : 'text-destructive';
  }
}
