import { Component, computed, inject, input } from '@angular/core';
import { HlmSkeleton } from '@spartan-ng/helm/skeleton';
import { signoDeTono } from '@core/state/economia';
import { IconComponent, IconName } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

export type ModoDeCifras = 'mosaicos' | 'tarjeta' | 'franja';

interface CifraDeInicio {
  readonly id: string;
  readonly icono: IconName;
  readonly etiqueta: string;
  readonly valor: string;
  readonly cambio: number | null;
  readonly subirEsBueno: boolean;
  readonly fondo: string;
  readonly color: string;
}

const CONTENEDOR: Readonly<Record<ModoDeCifras, string>> = {
  mosaicos: 'grid grid-cols-2 gap-2.5 @[36rem]:grid-cols-[repeat(auto-fit,minmax(0,1fr))] @[36rem]:grid-flow-col',
  tarjeta: 'grid h-full grid-cols-2 content-center gap-x-4 gap-y-3 rounded-card bg-card p-4 shadow-card',
  franja: 'grid grid-flow-col auto-cols-fr gap-4 rounded-card bg-card p-4 shadow-card',
};

@Component({
  selector: 'fin-inicio-cifras',
  imports: [HlmSkeleton, IconComponent],
  host: { class: '@container block min-w-0', 'data-slot': 'cifras-de-inicio', 'data-visual': 'indicadores' },
  template: `
    <ul [class]="contenedor()" [attr.aria-busy]="f.cargandoSinDatos()">
      @for (cifra of cifras(); track cifra.id) {
        <li
          class="grid min-w-0 content-start gap-0.5"
          [class]="modo() === 'mosaicos' ? 'rounded-card p-3 ' + cifra.fondo : ''"
          [attr.data-indicador]="cifra.id"
        >
          <p class="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
            @if (modo() === 'mosaicos') {
              <fin-icon [name]="cifra.icono" class="shrink-0 [--icon-size:14px]" [class]="cifra.color" />
            }
            <span class="min-w-0">{{ cifra.etiqueta }}</span>
          </p>
          <p
            data-slot="cifra-del-indicador"
            class="text-[clamp(0.95rem,6cqw,1.25rem)] leading-tight font-bold tracking-tight tabular-nums wrap-anywhere"
            [class]="cifra.color"
          >
            @if (f.cargandoSinDatos()) {
              <span hlmSkeleton class="inline-block h-[0.8em] w-3/4"></span>
            } @else {
              {{ cifra.valor }}
            }
          </p>
          <p class="min-h-[1lh] text-xs text-muted-foreground">
            @if (f.cargandoSinDatos()) {
              <span hlmSkeleton class="inline-block h-[0.8em] w-1/2"></span>
            } @else if (cifra.cambio !== null) {
              <span data-slot="variacion-del-indicador">
                <span class="font-semibold" [class]="claseDelCambio(cifra)"
                  ><span aria-hidden="true">{{ flecha(cifra.cambio) }}</span> {{ porcentaje(cifra.cambio) }}</span
                >
                {{ f.i18n.t('summary.kpi.vsPrevious') }}
              </span>
            }
          </p>
        </li>
      }
    </ul>
  `,
})
export class InicioCifrasComponent {
  protected readonly f = inject(DashboardFachada);
  readonly modo = input<ModoDeCifras>('mosaicos');
  protected readonly contenedor = computed(() => CONTENEDOR[this.modo()]);

  protected readonly cifras = computed<CifraDeInicio[]>(() => {
    const f = this.f;
    const ver = f.verKpis();
    const neto = f.net();
    const tasa = f.tasaDeAhorro();
    const cifras: CifraDeInicio[] = [];
    if (ver.ingresos)
      cifras.push({
        id: 'ingresos',
        icono: 'arrowDown',
        etiqueta: f.i18n.t('summary.kpi.income'),
        valor: this.conSigno(f.income()),
        cambio: f.cambioDeIngresos(),
        subirEsBueno: true,
        fondo: 'bg-success-soft',
        color: 'text-success',
      });
    if (ver.gastos)
      cifras.push({
        id: 'gastos',
        icono: 'arrowUp',
        etiqueta: f.i18n.t('summary.kpi.expense'),
        valor: this.conSigno(-f.expense()),
        cambio: f.cambioDeGastos(),
        subirEsBueno: false,
        fondo: 'bg-danger-soft',
        color: 'text-destructive',
      });
    if (ver.balance)
      cifras.push(
        {
          id: 'neto',
          icono: 'movements',
          etiqueta: f.i18n.t('summary.kpi.net'),
          valor: this.conSigno(neto),
          cambio: f.cambioDelNeto(),
          subirEsBueno: true,
          fondo: 'bg-accent',
          color: neto < 0 ? 'text-destructive' : 'text-success',
        },
        {
          id: 'ahorro',
          icono: 'percent',
          etiqueta: f.i18n.t('summary.kpi.savings'),
          valor: tasa === null ? '—' : `${tasa} %`,
          cambio: f.cambioDeLaTasa(),
          subirEsBueno: true,
          fondo: 'bg-accent',
          color: 'text-primary',
        },
      );
    return cifras;
  });

  private conSigno(valor: number): string {
    const signo = valor === 0 ? '' : signoDeTono(valor > 0 ? 'ingreso' : 'gasto');
    return signo + this.f.dinero(Math.abs(valor));
  }

  protected flecha(cambio: number): string {
    if (cambio === 0) return '▬';
    return cambio > 0 ? '▲' : '▼';
  }

  protected porcentaje(cambio: number): string {
    const magnitud = Math.abs(cambio);
    return `${new Intl.NumberFormat(this.f.idioma(), { maximumFractionDigits: magnitud >= 10 ? 0 : 1 }).format(magnitud)} %`;
  }

  protected claseDelCambio(cifra: CifraDeInicio): string {
    const cambio = cifra.cambio ?? 0;
    if (cambio === 0) return 'text-muted-foreground';
    return cambio > 0 === cifra.subirEsBueno ? 'text-success' : 'text-destructive';
  }
}
