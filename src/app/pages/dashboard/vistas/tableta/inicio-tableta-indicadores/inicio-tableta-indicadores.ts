import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, inject, input } from '@angular/core';
import { BarraDeAvanceComponent, NivelDeAvance } from '@ui/barra-de-avance';
import { IconComponent, IconName } from '@ui/icon';
import { DashboardFachada } from '../../../dashboard.fachada';
import { barrasDeIndicadores } from '../../../dominio/inicio-tableta-barras';

interface FilaDeIndicador {
  readonly id: string;
  readonly icono: IconName;
  readonly etiqueta: string;
  readonly valor: string;
  readonly cambio: number | null;
  readonly subirEsBueno: boolean;
  readonly barra: number;
  readonly nivel: NivelDeAvance;
  readonly tono: string;
}

@Component({
  selector: 'fin-inicio-tableta-indicadores',
  imports: [HlmTooltip, BarraDeAvanceComponent, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'indicadores-tableta', 'data-visual': 'indicadores' },
  template: `
    @if (modo() === 'lista') {
      <section class="grid gap-4 rounded-card bg-card p-5 shadow-card" [attr.aria-label]="f.i18n.t('summary.kpi.net')">
        <ul class="grid gap-5">
          @for (fila of filas(); track fila.id) {
            <li class="grid gap-2" [attr.data-indicador]="fila.id">
              <div class="flex items-center gap-3">
                <span class="grid size-10 shrink-0 place-items-center rounded-full" [class]="fila.tono">
                  <fin-icon [name]="fila.icono" />
                </span>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm text-muted-foreground">{{ fila.etiqueta }}</p>
                  <p class="truncate text-lg leading-tight font-bold tabular-nums" [hlmTooltip]="fila.valor">
                    {{ fila.valor }}
                  </p>
                </div>
                @if (fila.cambio !== null) {
                  <span
                    class="shrink-0 text-sm font-semibold tabular-nums"
                    [class]="claseDelCambio(fila)"
                    data-slot="variacion-del-indicador"
                  >
                    <span aria-hidden="true">{{ flecha(fila.cambio) }}</span> {{ texto(fila.cambio) }}
                  </span>
                }
              </div>
              <fin-barra-de-avance
                grosor="fina"
                [nivel]="fila.nivel"
                [porcentaje]="fila.barra"
                [etiqueta]="fila.etiqueta"
              />
            </li>
          }
        </ul>
      </section>
    } @else {
      <ul class="grid h-full min-w-0 auto-rows-fr grid-cols-2 gap-2">
        @for (fila of filas(); track fila.id) {
          <li
            class="grid min-w-0 content-center gap-1.5 rounded-card bg-card p-2.5 shadow-card"
            [attr.data-indicador]="fila.id"
          >
            <div class="flex min-w-0 items-center justify-between gap-1.5">
              <p
                class="min-w-0 truncate text-sm leading-tight font-bold tabular-nums min-[760px]:text-lg"
                [hlmTooltip]="fila.valor"
              >
                {{ fila.valor }}
              </p>
              <span class="grid size-7 shrink-0 place-items-center rounded-full" [class]="fila.tono">
                <fin-icon [name]="fila.icono" class="[--icon-size:14px]" />
              </span>
            </div>
            <div class="min-w-0">
              <p class="line-clamp-2 text-xs font-semibold text-muted-foreground">{{ fila.etiqueta }}</p>
              @if (fila.cambio !== null) {
                <p class="truncate text-xs font-semibold tabular-nums" [class]="claseDelCambio(fila)">
                  <span aria-hidden="true">{{ flecha(fila.cambio) }}</span> {{ texto(fila.cambio) }}
                </p>
              }
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class InicioTabletaIndicadoresComponent {
  protected readonly f = inject(DashboardFachada);
  readonly modo = input<'lista' | 'mosaicos'>('lista');

  private readonly barras = computed(() =>
    barrasDeIndicadores({
      ingresos: this.f.income(),
      gastos: this.f.expense(),
      neto: this.f.net(),
      tasaDeAhorro: this.f.tasaDeAhorro(),
    }),
  );

  protected readonly filas = computed<FilaDeIndicador[]>(() => {
    const barras = this.barras();
    const t = (clave: string) => this.f.i18n.t(clave);
    const filas: FilaDeIndicador[] = [];
    if (this.f.verKpis().ingresos)
      filas.push({
        id: 'ingresos',
        icono: 'arrowDown',
        etiqueta: t('summary.kpi.income'),
        valor: this.f.cifraCompacta(this.f.income()),
        cambio: this.f.cambioDeIngresos(),
        subirEsBueno: true,
        barra: barras.ingresos,
        nivel: 'ok',
        tono: 'bg-success-soft text-success',
      });
    if (this.f.verKpis().gastos)
      filas.push({
        id: 'gastos',
        icono: 'arrowUp',
        etiqueta: t('summary.kpi.expense'),
        valor: this.f.cifraCompacta(this.f.expense()),
        cambio: this.f.cambioDeGastos(),
        subirEsBueno: false,
        barra: barras.gastos,
        nivel: 'excedido',
        tono: 'bg-danger-soft text-destructive',
      });
    if (this.f.verKpis().balance) {
      filas.push({
        id: 'neto',
        icono: 'savings',
        etiqueta: t('summary.kpi.net'),
        valor: this.f.cifraCompacta(this.f.net()),
        cambio: this.f.cambioDelNeto(),
        subirEsBueno: true,
        barra: barras.neto,
        nivel: 'acento',
        tono: 'bg-accent text-primary',
      });
      filas.push({
        id: 'ahorro',
        icono: 'percent',
        etiqueta: t('summary.kpi.savings'),
        valor: this.f.tasaDeAhorro() === null ? '—' : `${this.f.tasaDeAhorro()} %`,
        cambio: this.f.cambioDeLaTasa(),
        subirEsBueno: true,
        barra: barras.ahorro,
        nivel: 'alerta',
        tono: 'bg-warning-soft text-warning',
      });
    }
    return filas;
  });

  protected flecha(cambio: number): string {
    if (cambio === 0) return '▬';
    return cambio > 0 ? '▲' : '▼';
  }

  protected texto(cambio: number): string {
    const magnitud = Math.abs(cambio);
    return `${magnitud.toFixed(magnitud >= 10 ? 0 : 1)} %`;
  }

  protected claseDelCambio(fila: FilaDeIndicador): string {
    const cambio = fila.cambio ?? 0;
    if (cambio === 0) return 'text-muted-foreground';
    return cambio > 0 === fila.subirEsBueno ? 'text-success' : 'text-destructive';
  }
}
