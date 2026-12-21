import { Component, computed, effect, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DashboardsApi, type TipoDeVista } from '@core/api';
import { AppStore, clasificar } from '@core/state';
import { MovementKind } from '@core/utils/movement-kinds';
import { conciliarFoto, leerFotos } from '../../../../features/planning/dominio/historial-del-plan';
import { crearMovimientosDelPeriodo } from '@shared/historia';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartCardComponent, ChartThemeService, type ChartOption } from '@ui/chart';
import { UiSelectComponent } from '@ui/select';
import { catchError, forkJoin, of } from 'rxjs';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-comparacion-estadistica',
  imports: [FormsModule, HlmButton, ChartCardComponent, UiSelectComponent],
  template: `
    @if (permitida()) {
      <section
        class="my-4 grid min-w-0 gap-3 rounded-lg border border-border bg-card p-3"
        data-slot="estadistica-proyectado-real"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-base font-semibold">{{ t('title') }}</h2>
          <button hlmBtn variant="outline" type="button" [attr.aria-expanded]="abierto()" (click)="alternar()">
            {{ t(abierto() ? 'hide' : 'open') }}
          </button>
        </div>
        @if (abierto()) {
          <p class="text-sm text-muted-foreground">{{ t('source') }}</p>
          @if (cargando()) {
            <p role="status">{{ f.i18n.t('dashboard.stats.loading') }}</p>
          }
          @if (error()) {
            <p role="status">{{ f.i18n.t('dashboard.stats.partial') }}</p>
          }
          @if (!cargando() && !error() && !planes().length) {
            <p role="status">{{ t('empty') }}</p>
          }
          @if (planes().length) {
            <div class="grid gap-3 lg:grid-cols-3">
              <fin-select
                [ariaLabel]="t('plan')"
                [options]="opciones()"
                [ngModel]="planId()"
                (ngModelChange)="planId.set($event)"
              />
              @if (fotos().length) {
                <fin-select
                  [ariaLabel]="t('snapshot')"
                  [options]="opcionesFotos()"
                  [ngModel]="fotoId()"
                  (ngModelChange)="fotoId.set($event)"
                />
              }
              @if (meses().length) {
                <fin-select
                  [ariaLabel]="f.i18n.t('dashboard.stats.cashMonth')"
                  [options]="meses()"
                  [ngModel]="mes()"
                  (ngModelChange)="mes.set($event)"
                />
              }
            </div>
            @if (cargandoPlan() || consulta.cargando()) {
              <p role="status">{{ f.i18n.t('dashboard.stats.loading') }}</p>
            } @else if (errorPlan() || (rango() && !consulta.completos())) {
              <p role="status">{{ f.i18n.t('dashboard.stats.partial') }}</p>
            } @else if (!meses().length) {
              <p role="status">{{ t('empty') }}</p>
            } @else if (seleccion(); as fila) {
              <div class="grid gap-3 xl:grid-cols-2">
                <fin-chart-card [title]="t('title')" [option]="grafica()" [height]="240" />
                <div class="min-w-0">
                  <p class="text-sm">
                    {{ f.i18n.t('planning.hub.difference') }}:
                    <strong>{{ f.dinero(fila.diferencia!) }}</strong>
                    @if (fila.previsto !== 0) {
                      ({{
                        ((fila.diferencia! / abs(fila.previsto)) * 100).toLocaleString(store.preferences().locale, {
                          maximumFractionDigits: 1,
                        })
                      }}
                      %)
                    }
                  </p>
                  <p class="mt-2 text-xs text-muted-foreground">{{ t('movementsHint') }}</p>
                  <ul class="mt-2 divide-y divide-border" [class]="flujoNatural() ? '' : 'max-h-52 overflow-auto'">
                    @for (m of movimientos(); track m.id) {
                      <li class="flex items-center justify-between gap-2 py-1 text-sm">
                        @if (f.permite(f.P.dashboard.detalle.ver)) {
                          <button
                            hlmBtn
                            variant="ghost"
                            type="button"
                            class="min-w-0 justify-start"
                            (click)="f.abrirMovimiento(m.id)"
                          >
                            <span class="truncate">{{ m.description || m.category }}</span>
                          </button>
                        } @else {
                          <span class="min-w-0 truncate">{{ m.description || m.category }}</span>
                        }
                        <span class="shrink-0 tabular-nums">{{ f.dinero(m.amount) }}</span>
                      </li>
                    }
                  </ul>
                </div>
              </div>
            }
          }
        }
      </section>
    }
  `,
})
export class ComparacionEstadisticaComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly store = inject(AppStore);
  private readonly api = inject(DashboardsApi);
  private readonly tema = inject(ChartThemeService);
  protected readonly abs = Math.abs;
  protected readonly abierto = signal(false);
  readonly flujoNatural = input(false);
  readonly expandido = output<boolean>();
  protected alternar(): void {
    this.abierto.update((v) => !v);
    this.expandido.emit(this.abierto());
  }
  protected readonly cargando = signal(false);
  protected readonly error = signal(false);
  protected readonly cargandoPlan = signal(false);
  protected readonly errorPlan = signal(false);
  protected readonly permitida = computed(
    () =>
      !this.f.cifrasOcultas() &&
      this.f.puedeVerEstadistica() &&
      this.f.permite(this.f.P.planificacion.ver) &&
      this.f.permite(this.f.P.dashboard.kpi.ingresos) &&
      this.f.permite(this.f.P.graficas.familias.lineas),
  );
  protected readonly planes = signal<readonly { value: string; label: string; tipo: TipoDeVista; id: string }[]>([]);
  protected readonly opciones = computed(() => this.planes());
  protected readonly planId = linkedSignal(() => this.planes()[0]?.value ?? '');
  private readonly fotosGuardadas = signal<ReturnType<typeof leerFotos>>([]);
  protected readonly fotos = computed(() =>
    this.fotosGuardadas().filter((f) => f.moneda === this.store.baseCurrency()),
  );
  protected readonly opcionesFotos = computed(() =>
    this.fotos().map((f) => ({ value: f.id, label: f.nombre + ' · ' + f.fecha })),
  );
  protected readonly fotoId = linkedSignal(() => this.fotos()[0]?.id ?? '');
  private readonly foto = computed(() => this.fotos().find((f) => f.id === this.fotoId()));
  protected readonly meses = computed(() =>
    [
      ...new Set(
        this.foto()
          ?.meses.filter((m) => m.mes < this.store.hoy().slice(0, 7))
          .map((m) => m.mes),
      ),
    ]
      .sort()
      .map((m) => ({ value: m, label: m })),
  );
  protected readonly mes = linkedSignal(() => this.meses().at(-1)?.value ?? '');
  protected readonly rango = computed(() => {
    const meses = this.meses();
    if (!this.abierto() || !this.permitida() || !meses.length) return null;
    const [a, m] = meses[meses.length - 1].value.split('-').map(Number);
    return { start: meses[0].value + '-01', end: new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10) };
  });
  protected readonly consulta = crearMovimientosDelPeriodo(this.rango);
  private readonly cuentas = computed(
    () =>
      new Set(
        this.store
          .data()
          .accounts.filter((c) => c.type !== 'credit' && c.currency === this.store.baseCurrency())
          .map((c) => c.id),
      ),
  );
  private readonly reales = computed(() => {
    const base = this.consulta.movimientosApi();
    if (!base || !this.consulta.completos() || !this.permitida()) return [];
    const validos = new Set(base.filter((m) => m.kind !== MovementKind.openingBalance).map((m) => m.id));
    return this.consulta.movimientos().filter((m) => validos.has(m.id));
  });
  private readonly filas = computed(() => {
    const foto = this.foto(),
      rango = this.rango();
    if (!foto || !rango || !this.cuentas().size) return [];
    return conciliarFoto(
      foto,
      this.reales(),
      this.cuentas(),
      rango,
      this.consulta.completos() && !!this.consulta.movimientosApi(),
      this.store.hoy(),
    ).filter((m) => m.real !== null);
  });
  protected readonly seleccion = computed(() => this.filas().find((m) => m.mes === this.mes()));
  protected readonly movimientos = computed(() =>
    this.reales()
      .filter(
        (m) =>
          m.date.startsWith(this.mes() + '-') &&
          this.cuentas().has(m.accountId) &&
          m.status === 'confirmed' &&
          !m.anulado &&
          Number.isFinite(m.amount) &&
          ['entra', 'sale'].includes(clasificar(m).flujo),
      )
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
      .slice(0, 12),
  );
  protected readonly grafica = computed<ChartOption>(() => {
    const p = this.tema.palette();
    const filas = this.filas();
    const series = [
      {
        name: this.f.i18n.t('planning.health.planned'),
        type: 'line' as const,
        lineStyle: { type: 'dashed' as const },
        data: filas.map((x) => x.previsto),
      },
      { name: this.f.i18n.t('planning.health.actual'), type: 'line' as const, data: filas.map((x) => x.real) },
    ];
    return {
      color: [p.muted, p.accent],
      legend: { top: 0, textStyle: { color: p.text } },
      grid: { top: 36, left: 8, right: 14, bottom: 12, outerBoundsMode: 'same' },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => this.f.dinero(Number(v)) },
      xAxis: { type: 'category', data: filas.map((x) => x.mes) },
      yAxis: { type: 'value' },
      series,
    };
  });

  constructor() {
    effect((limpiar) => {
      const tipos = this.tiposPermitidos();
      // El alcance cambia cuando se reemplaza la sesion o la organizacion activa.
      this.store.user();
      this.store.organization();
      this.planes.set([]);
      this.error.set(false);
      this.cargando.set(false);
      if (!this.abierto() || !this.permitida() || !tipos.length) return;
      this.cargando.set(true);
      const sub = forkJoin(tipos.map((tipo) => this.api.lista(tipo).pipe(catchError(() => of(null))))).subscribe(
        (resp) => {
          this.planes.set(
            resp.flatMap((planes, i) =>
              (planes ?? [])
                .filter((p) => p.isMine)
                .map((p) => ({
                  tipo: tipos[i],
                  id: p.id,
                  value: tipos[i] + ':' + p.id,
                  label: p.name,
                })),
            ),
          );
          this.error.set(resp.some((p) => p === null));
          this.cargando.set(false);
        },
      );
      limpiar(() => sub.unsubscribe());
    });
    effect((limpiar) => {
      const plan = this.planes().find((p) => p.value === this.planId());
      this.fotosGuardadas.set([]);
      this.errorPlan.set(false);
      this.cargandoPlan.set(false);
      if (!this.abierto() || !this.permitida() || !plan) return;
      this.cargandoPlan.set(true);
      const sub = this.api.una(plan.tipo, plan.id).subscribe({
        next: (p) => {
          try {
            this.fotosGuardadas.set(p.isMine ? leerFotos(JSON.parse(p.layoutJson ?? 'null')?.fotosDelPlan) : []);
          } catch {
            this.errorPlan.set(true);
          }
          this.cargandoPlan.set(false);
        },
        error: () => {
          this.errorPlan.set(true);
          this.cargandoPlan.set(false);
        },
      });
      limpiar(() => sub.unsubscribe());
    });
  }
  private tiposPermitidos(): TipoDeVista[] {
    const p = this.f.P.planificacion;
    return (
      [
        ['plan.deudas', p.deudas.ver],
        ['plan.compras', p.compras.ver],
        ['plan.vacaciones', p.vacaciones.ver],
        ['plan.inversiones', p.inversiones.ver],
      ] as const
    )
      .filter(([, permiso]) => this.f.permite(permiso))
      .map(([tipo]) => tipo);
  }
  protected t(clave: string) {
    return this.f.i18n.t(`dashboard.stats.compare.${clave}`);
  }
}
