import { Component, DestroyRef, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CompromisosService } from '@core/compromisos';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartComponent, ChartThemeService, type ChartOption } from '@ui/chart';
import { UiSelectComponent } from '@ui/select';
import { Pantalla } from '@ui/pantalla';
import { ExploradorFachada } from '../../explorador.fachada';
import { CalendarioDePagosComponent } from './calendario-de-pagos';
import { historialDeCartera } from '../../dominio/historial-de-cartera';

const METRICAS = ['saldo', 'abonado', 'reversado'] as const;
type Metrica = (typeof METRICAS)[number];

@Component({
  selector: 'fin-historial-de-cartera',
  imports: [FormsModule, HlmButton, ChartComponent, UiSelectComponent, CalendarioDePagosComponent],
  host: { class: 'block min-w-0' },
  template: `
    @if (permitido()) {
      <section class="mb-3 rounded-card border border-border bg-card p-2" data-slot="explorador-cartera">
        <button
          hlmBtn
          variant="ghost"
          size="sm"
          type="button"
          class="w-full justify-between pointer-coarse:min-h-11"
          [attr.aria-expanded]="abierto()"
          (click)="abierto.set(!abierto())"
        >
          {{ t('titulo') }} <span aria-hidden="true">{{ abierto() ? '⌃' : '⌄' }}</span>
        </button>
        @if (abierto()) {
          <div class="grid gap-2 p-2">
            <p class="text-xs text-muted-foreground">{{ t('alcance', { desde: e.rango().start, hasta: hasta() }) }}</p>
            @if (recurso.estado() === 'error') {
              <p role="alert">{{ t('error') }}</p>
              <button
                hlmBtn
                variant="outline"
                size="sm"
                type="button"
                class="justify-self-start"
                (click)="recurso.recargar()"
              >
                {{ t('retry') }}
              </button>
            } @else if (recurso.estado() !== 'listo') {
              <p role="status" class="text-sm text-muted-foreground">{{ t('loading') }}</p>
            } @else if (personas() === null) {
              <p role="status" class="text-sm">{{ t('limite') }}</p>
            } @else if (!monedas().length) {
              <p role="status" class="text-sm text-muted-foreground">{{ t('vacio') }}</p>
            } @else {
              <div class="flex flex-wrap gap-2">
                <fin-select
                  class="w-36"
                  [options]="monedas()"
                  [ngModel]="moneda()"
                  (ngModelChange)="moneda.set($event)"
                  [ariaLabel]="t('moneda')"
                />
                <fin-select
                  class="w-48"
                  [options]="metricas()"
                  [ngModel]="metrica()"
                  (ngModelChange)="metrica.set($event)"
                  [ariaLabel]="t('metrica')"
                />
                <fin-select
                  class="min-w-52 flex-1"
                  [options]="personasParaGrafica()"
                  [ngModel]="persona()"
                  (ngModelChange)="persona.set($event)"
                  [ariaLabel]="t('persona')"
                />
              </div>
              @if (faltantes()) {
                <p role="status" class="rounded-card border border-border bg-muted px-3 py-2 text-sm">
                  {{ t('incompleto', { cantidad: faltantes() }) }}
                </p>
              }
              @if (opcion(); as grafica) {
                <fin-chart [option]="grafica" [height]="235" [ariaLabel]="t(metrica())" />
              }
              <div
                class="max-h-56 overflow-auto overscroll-contain"
                role="region"
                tabindex="0"
                [attr.aria-label]="t('titulo')"
              >
                <table class="w-full text-sm tabular-nums">
                  <thead class="sticky top-0 bg-card">
                    <tr class="border-b border-border text-start">
                      <th scope="col" class="p-2 text-start">{{ t('persona') }}</th>
                      <th scope="col" class="p-2 text-end">{{ t('saldo') }}</th>
                      <th scope="col" class="p-2 text-end">{{ t('pagos') }}</th>
                      <th scope="col" class="p-2 text-end">{{ t('ultimo') }}</th>
                      <th scope="col" class="p-2 text-end">{{ t('frecuencia') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (fila of filtradas(); track fila.clave) {
                      <tr class="border-b border-border">
                        <th scope="row" class="p-2 text-start font-medium">{{ fila.persona }}</th>
                        <td class="whitespace-nowrap p-2 text-end">
                          {{ fila.sinHistorial ? '—' : dinero(fila.cierres.at(-1)?.saldo ?? 0) }}
                        </td>
                        <td class="p-2 text-end">{{ fila.sinHistorial ? '—' : fila.pagos }}</td>
                        <td class="whitespace-nowrap p-2 text-end">
                          {{ fila.sinHistorial ? '—' : (fila.ultimoPago ?? '—') }}
                        </td>
                        <td class="whitespace-nowrap p-2 text-end">
                          {{
                            fila.sinHistorial || fila.diasEntrePagos === null
                              ? '—'
                              : t('dias', { cantidad: redondear(fila.diasEntrePagos) })
                          }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              @if (personaSeleccionada(); as fila) {
                <fin-calendario-de-pagos-en-cartera [persona]="fila" [desde]="e.rango().start" [hasta]="hasta()" />
              }
              @if (actividad().length) {
                <div
                  class="max-h-44 overflow-auto overscroll-contain"
                  role="region"
                  tabindex="0"
                  [attr.aria-label]="t('actividad')"
                >
                  <table class="w-full text-sm tabular-nums">
                    <caption class="caption-top p-2 text-start font-medium">
                      {{
                        t('actividad')
                      }}
                    </caption>
                    <thead class="sticky top-0 bg-card">
                      <tr>
                        <th scope="col" class="p-2 text-start">{{ i18n.t('dashboard.dimension.date') }}</th>
                        <th scope="col" class="p-2 text-end">{{ t('abonado') }}</th>
                        <th scope="col" class="p-2 text-end">{{ t('reversado') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (dia of actividad(); track dia.fecha) {
                        <tr class="border-b border-border">
                          <th scope="row" class="p-2 text-start font-normal">{{ dia.fecha }}</th>
                          <td class="whitespace-nowrap p-2 text-end">{{ dinero(dia.abonado) }}</td>
                          <td class="whitespace-nowrap p-2 text-end">{{ dinero(dia.reversado) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            }
          </div>
        }
      </section>
    }
  `,
})
export class HistorialDeCarteraComponent {
  protected readonly e = inject(ExploradorFachada);
  private readonly store = inject(AppStore);
  protected readonly i18n = inject(I18nService);
  private readonly tema = inject(ChartThemeService);
  private readonly pantalla = inject(Pantalla);
  private readonly ref = inject(DestroyRef);
  private readonly permisos = inject(CAPABILITIES);
  protected readonly permitido = computed(() => this.permisos.allows(P.personas.obligaciones.listar));
  protected readonly recurso = inject(CompromisosService).obligaciones;
  protected readonly abierto = signal(false);
  protected readonly t = (clave: string, params?: Record<string, string | number>) =>
    this.i18n.t('reports.explorer.cartera.' + clave, params);
  protected readonly hasta = computed(() => {
    const hasta = this.e.rango().end;
    return hasta < this.store.hoy() ? hasta : this.store.hoy();
  });
  protected readonly personas = computed(() =>
    this.abierto() && this.permitido() && this.recurso.estado() === 'listo'
      ? historialDeCartera(this.recurso.valor() ?? [], this.e.rango().start, this.hasta())
      : [],
  );
  protected readonly monedas = computed(() =>
    [...new Set(this.personas()?.map(({ moneda }) => moneda) ?? [])].map((value) => ({ value, label: value })),
  );
  protected readonly moneda = linkedSignal(
    () =>
      this.monedas().find(({ value }) => value === this.store.baseCurrency())?.value ?? this.monedas()[0]?.value ?? '',
  );
  protected readonly metrica = signal<Metrica>('saldo');
  protected readonly metricas = computed(() => METRICAS.map((value) => ({ value, label: this.t(value) })));
  protected readonly filtradas = computed(() =>
    (this.personas() ?? []).filter((fila) => fila.moneda === this.moneda()),
  );
  private readonly completas = computed(() => this.filtradas().filter((fila) => !fila.sinHistorial));
  protected readonly faltantes = computed(() => this.filtradas().reduce((total, fila) => total + fila.sinHistorial, 0));
  protected readonly persona = linkedSignal({ source: this.moneda, computation: () => '' });
  protected readonly personaSeleccionada = computed(() =>
    this.completas().find((fila) => fila.clave === this.persona()),
  );
  protected readonly actividad = computed(() => this.personaSeleccionada()?.actividad ?? []);
  protected readonly personasParaGrafica = computed(() => [
    { value: '', label: this.t('principales') },
    ...this.completas().map((fila) => ({ value: fila.clave, label: this.nombreDeSerie(fila) })),
  ]);
  private nombreDeSerie(fila: { clave: string; persona: string }): string {
    const homonimos = this.completas().filter((f) => f.persona === fila.persona);
    return homonimos.length > 1
      ? fila.persona + ' (' + (homonimos.findIndex((f) => f.clave === fila.clave) + 1) + ')'
      : fila.persona;
  }
  protected readonly opcion = computed<ChartOption | null>(() => {
    const completas = this.completas();
    const seleccionada = completas.find((fila) => fila.clave === this.persona());
    const filas = seleccionada ? [seleccionada] : completas.slice(0, 8);
    const cortes = filas[0]?.cierres;
    if (!cortes?.length) return null;
    const palette = this.tema.palette();
    const metrica = this.metrica();
    const enTableta = this.pantalla.dispositivo() === 'tableta';
    return {
      color: [...palette.categorical],
      grid: { top: enTableta ? 48 : 38, bottom: 26, containLabel: true, left: 14, right: 12 },
      legend: {
        type: 'scroll',
        textStyle: { color: palette.text },
        ...(enTableta ? { top: 4, left: 12, right: 12, tooltip: { show: true } } : {}),
      },
      xAxis: {
        type: 'category',
        data: cortes.map((c) => c.fecha),
        axisLabel: {
          color: palette.muted,
          ...(enTableta ? { hideOverlap: true, showMinLabel: true, showMaxLabel: true } : {}),
        },
      },
      yAxis: { type: 'value', axisLabel: { color: palette.muted }, splitLine: { lineStyle: { color: palette.line } } },
      tooltip: { trigger: 'axis', valueFormatter: (valor: unknown) => this.dinero(Number(valor)) },
      series: filas.map((fila) => ({
        name: this.nombreDeSerie(fila),
        type: metrica === 'saldo' ? ('line' as const) : ('bar' as const),
        data: fila.cierres.map((cierre) => cierre[metrica]),
        emphasis: { focus: 'series' as const },
      })),
    };
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.abierto() || !this.permitido()) return;
      untracked(() => this.recurso.solicitar(this.ref));
      onCleanup(() => untracked(() => this.recurso.soltar(this.ref)));
    });
  }

  protected dinero(monto: number): string {
    return new Intl.NumberFormat(this.store.preferences().locale, {
      style: 'currency',
      currency: this.moneda() || this.store.baseCurrency(),
    }).format(monto);
  }

  protected redondear(dias: number): number {
    return Math.round(dias * 10) / 10;
  }
}
