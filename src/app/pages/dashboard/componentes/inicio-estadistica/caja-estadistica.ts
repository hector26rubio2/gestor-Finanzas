import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AppStore } from '@core/state';
import { MovementKind } from '@core/utils/movement-kinds';
import { crearMovimientosDelPeriodo } from '@shared/historia';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartCardComponent, ChartThemeService, type ChartOption } from '@ui/chart';
import { DashboardFachada } from '../../dashboard.fachada';
import { bandaEmpiricaDeCaja, cajaPorMes, estimarCaja, rangoDeCaja } from '../../dominio/caja-estadistica';

@Component({
  selector: 'fin-caja-estadistica',
  imports: [ChartCardComponent, HlmButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <section
      class="my-4 grid min-w-0 gap-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3"
      aria-labelledby="estadistica-escenario"
      data-slot="escenario-estadistico"
    >
      <h2 id="estadistica-escenario" class="text-base font-semibold">{{ t('Projection') }}</h2>
      <p class="text-sm text-[var(--muted)]">{{ t('Hint') }}</p>
      @if (!permitida()) {
        <p role="status" class="text-sm">{{ t('Unavailable') }}</p>
      } @else {
        <div class="flex flex-wrap gap-x-5 gap-y-2">
          @for (filtro of filtros; track filtro.clave) {
            <fieldset [attr.data-slot]="'caja-estadistica-' + filtro.clave">
              <legend class="mb-1 text-xs font-semibold">{{ t(filtro.clave) }}</legend>
              <div class="flex flex-wrap gap-1">
                @for (n of filtro.opciones; track n) {
                  <button
                    hlmBtn
                    type="button"
                    size="sm"
                    [variant]="filtro.valor() === n ? 'secondary' : 'outline'"
                    [attr.aria-pressed]="filtro.valor() === n"
                    (click)="filtro.valor.set(n)"
                  >
                    {{ t('MonthCount', { count: n }) }}
                  </button>
                }
              </div>
            </fieldset>
          }
        </div>
        @if (consulta.cargando()) {
          <p role="status" class="text-sm">{{ f.i18n.t('dashboard.stats.loading') }}</p>
        } @else if (historia() === null) {
          <p role="status" class="text-sm">{{ f.i18n.t('dashboard.stats.partial') }}</p>
          <button
            hlmBtn
            type="button"
            size="sm"
            variant="outline"
            class="justify-self-start"
            (click)="consulta.reintentar()"
          >
            {{ t('Retry') }}
          </button>
        } @else if (!historia()?.length) {
          <p role="status" class="text-sm">{{ t('NoData') }}</p>
        } @else {
          <div class="grid min-w-0 items-start gap-3 xl:grid-cols-2">
            <div
              tabindex="0"
              role="region"
              [attr.aria-label]="t('Observed')"
              class="overflow-x-auto rounded-lg border border-[var(--line)] focus-visible:outline-2 focus-visible:outline-ring"
            >
              <table class="w-full border-collapse text-sm" data-slot="caja-estadistica-observada">
                <caption class="p-2 text-start font-semibold">
                  {{
                    t('Observed')
                  }}
                  ({{
                    store.baseCurrency()
                  }})
                </caption>
                <thead>
                  <tr class="bg-[var(--panel)] text-start">
                    <th scope="col" class="p-2 text-start">{{ t('Month') }}</th>
                    <th scope="col" class="p-2 text-end">{{ t('Inflow') }}</th>
                    <th scope="col" class="p-2 text-end">{{ t('Outflow') }}</th>
                    <th scope="col" class="p-2 text-end">{{ t('Net') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (m of historia(); track m.mes) {
                    <tr class="border-t border-[var(--line)] tabular-nums">
                      <th scope="row" class="p-2 text-start">{{ m.mes }}</th>
                      <td class="p-2 text-end">{{ f.dinero(m.entradas) }}</td>
                      <td class="p-2 text-end">{{ f.dinero(m.salidas) }}</td>
                      <td class="p-2 text-end">{{ f.dinero(m.neto) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (saldo() !== null) {
              <div class="min-w-0">
                <p class="mb-1 text-sm">
                  {{ t('Balance') }}: <strong>{{ f.dinero(saldo()!) }}</strong>
                </p>
                <fin-chart-card [title]="t('Estimate')" [option]="grafica()" [height]="220" />
              </div>
            } @else {
              <p role="status" class="text-sm">{{ t('Unavailable') }}</p>
            }
          </div>
          <p class="text-xs text-muted-foreground" data-slot="caja-banda-nota">
            {{ t(banda().length ? 'BandNote' : 'BandUnavailable') }}
          </p>
        }
        <p class="text-xs text-[var(--muted)]">{{ t('Source') }}</p>
      }
    </section>
  `,
})
export class CajaEstadisticaComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly store = inject(AppStore);
  private readonly tema = inject(ChartThemeService);
  private readonly meses = signal(3);
  private readonly horizonte = signal(3);
  protected readonly filtros = [
    { clave: 'History', valor: this.meses, opciones: [3, 6, 12] },
    { clave: 'Horizon', valor: this.horizonte, opciones: [1, 3, 6] },
  ];
  protected readonly permitida = computed(
    () =>
      this.f.puedeVerEstadistica() &&
      !this.f.cifrasOcultas() &&
      this.f.permite(this.f.P.dashboard.kpi.balance) &&
      this.f.permite(this.f.P.dashboard.kpi.ingresos) &&
      this.f.permite(this.f.P.graficas.familias.lineas),
  );
  private readonly cuentas = computed(() =>
    this.store.data().accounts.filter((c) => c.type !== 'credit' && c.currency === this.store.baseCurrency()),
  );
  private readonly ids = computed(() => new Set(this.cuentas().map((c) => c.id)));
  private readonly rango = computed(() => (this.permitida() ? rangoDeCaja(this.store.hoy(), this.meses()) : null));
  protected readonly consulta = crearMovimientosDelPeriodo(this.rango);
  protected readonly saldo = computed(() => {
    const saldos = this.store.saldosDelServidor();
    if (
      !this.permitida() ||
      !saldos ||
      this.store.saldosNoConfirmados() ||
      this.store.remoteState() !== 'ready' ||
      !this.cuentas().length ||
      this.cuentas().some((c) => !Number.isFinite(saldos.get(c.id)))
    )
      return null;
    return this.store.available();
  });
  protected readonly historia = computed(() => {
    const api = this.consulta.movimientosApi();
    if (!api || !this.permitida()) return null;
    const aperturas = new Set(api.filter((m) => m.kind === MovementKind.openingBalance).map((m) => m.id));
    return cajaPorMes(
      this.consulta.movimientos(),
      this.ids(),
      aperturas,
      this.store.hoy(),
      this.meses(),
      this.store.baseCurrency(),
      true,
    );
  });
  protected readonly banda = computed(() =>
    bandaEmpiricaDeCaja(
      (this.historia() ?? []).filter((m) => m.entradas !== 0 || m.salidas !== 0),
      this.saldo(),
      this.store.hoy(),
      this.horizonte(),
    ),
  );
  protected readonly grafica = computed<ChartOption>(() => {
    const puntos = estimarCaja(this.historia() ?? [], this.saldo(), this.store.hoy(), this.horizonte());
    const paleta = this.tema.palette();
    return {
      grid: { left: 10, right: 18, top: this.banda().length ? 34 : 12, bottom: 14, outerBoundsMode: 'same' },
      xAxis: { type: 'category', data: puntos.map((p) => p.mes), axisLabel: { color: paleta.muted } },
      yAxis: { type: 'value', axisLabel: { color: paleta.muted }, splitLine: { lineStyle: { color: paleta.line } } },
      tooltip: { trigger: 'axis', valueFormatter: (valor: unknown) => this.f.dinero(Number(valor)) },
      legend: this.banda().length ? { top: 0, textStyle: { color: paleta.text } } : undefined,
      series: [
        ...(this.banda().length
          ? [
              {
                name: this.t('BandLower'),
                type: 'line' as const,
                symbol: 'none',
                lineStyle: { type: 'dotted' as const },
                data: this.banda().map((p) => p.inferior),
              },
              {
                name: this.t('BandUpper'),
                type: 'line' as const,
                symbol: 'none',
                lineStyle: { type: 'dotted' as const },
                data: this.banda().map((p) => p.superior),
              },
            ]
          : []),
        {
          name: this.t('Estimate'),
          type: 'line',
          data: puntos.map((p) => p.estimado),
          itemStyle: { color: paleta.accent },
          lineStyle: { type: 'dashed', color: paleta.accent },
        },
      ],
      tablaAlternativa: {
        concepto: this.t('Month'),
        filas: puntos.map((p) => ({ nombre: p.mes, valor: p.estimado })),
        formato: (v) => this.f.dinero(v),
        locale: this.store.preferences().locale,
      },
    };
  });

  protected t(clave: string, params?: Record<string, string | number>): string {
    return this.f.i18n.t(`dashboard.stats.cash${clave}`, params);
  }
}
