import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { P } from '@core/modelo';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { crearMovimientosDelPeriodo } from '@shared/historia';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES } from '@core/state';
import { ChartComponent, ChartThemeService, type ChartOption } from '@ui/chart';
import {
  cierreDelMes,
  contextoDelMes,
  escalaTemporalDelPlan,
  franjaDelMes,
  montoEnPunto,
  puntosDelTiempo,
} from '../dominio/escala-temporal-del-plan';
import { FieldComponent } from '@ui/field';
import { UiSelectComponent } from '@ui/select';
import { PlanningFachada } from '../planning.fachada';
import { conciliarFoto, fotoDelPlan } from '../dominio/historial-del-plan';
import type { MesDeLiquidez } from '../dominio/liquidez-del-plan';
import { alertasDeVencimiento, cajaPorSemana, probarEstres, type SupuestoDelPlan } from '../dominio/salud-del-plan';
import { SeccionDelPlanComponent } from './seccion-del-plan/seccion-del-plan';

@Component({
  selector: 'fin-seguimiento-del-plan',
  imports: [
    RouterLink,
    ChartComponent,
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    SeccionDelPlanComponent,
    UiSelectComponent,
  ],
  host: { class: 'grid min-w-0 gap-3', 'data-slot': 'seguimiento-del-plan' },
  template: `
    <fin-seccion-del-plan [titulo]="t('weekly')" [plegable]="true" [spartan]="true" [abierta]="true">
      <p class="text-xs text-muted-foreground">{{ t('timingHint') }}</p>
      <div class="max-h-64 overflow-auto">
        <table class="w-full text-xs tabular-nums" data-slot="caja-semanal">
          <thead class="sticky top-0 bg-card">
            <tr class="text-muted-foreground">
              <th class="p-2 text-start">{{ t('week') }}</th>
              <th class="p-2 text-end">{{ t('inflow') }}</th>
              <th class="p-2 text-end">{{ t('outflow') }}</th>
              <th class="p-2 text-end">{{ t('weekBalance') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (fila of semanas(); track fila.inicio) {
              <tr class="border-t border-border">
                <th scope="row" class="p-1 text-start">
                  <button
                    hlmBtn
                    type="button"
                    size="sm"
                    variant="ghost"
                    [attr.aria-expanded]="semanaElegida() === fila.inicio"
                    (click)="alternarSemana(fila.inicio)"
                  >
                    {{ fila.inicio.slice(-2) }}–{{ fila.fin.slice(-2) }}
                  </button>
                </th>
                <td class="p-2 text-end">{{ f.money(fila.entradas) }}</td>
                <td class="p-2 text-end">{{ f.money(fila.salidas) }}</td>
                <td class="p-2 text-end" [class.text-destructive]="fila.saldo < 0 || fila.alertas.length > 0">
                  {{ f.money(fila.saldo) }}
                  @if (fila.alertas.length) {
                    <span class="block">{{ t('weekRisk') }}</span>
                  }
                </td>
              </tr>
              @if (semanaElegida() === fila.inicio) {
                <tr class="border-t border-border bg-muted/25">
                  <td colspan="4" class="px-2">
                    <ul class="divide-y divide-border" data-slot="detalle-caja-semanal">
                      @for (partida of fila.partidas; track partida.id) {
                        <li class="flex flex-wrap items-center justify-between gap-2 py-2">
                          <span>{{ partida.fecha }} · {{ partida.nombre }}</span>
                          <span class="font-semibold" [class.text-destructive]="partida.monto < 0">{{
                            f.money(partida.monto)
                          }}</span>
                          @if (puedeVerCalendario()) {
                            <a
                              hlmBtn
                              size="sm"
                              variant="outline"
                              routerLink="/calendar"
                              [queryParams]="{ vista: 'day', fecha: partida.fechaOrigen ?? partida.fecha }"
                              (click)="antesDeNavegar($event)"
                              [attr.aria-label]="t('openCalendar') + ': ' + partida.nombre"
                            >
                              {{ t('calendarDay') }}
                            </a>
                          }
                        </li>
                      } @empty {
                        <li class="py-2 text-muted-foreground">{{ t('noDatedItems') }}</li>
                      }
                    </ul>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </fin-seccion-del-plan>

    <fin-seccion-del-plan [titulo]="t('deadlines')" [plegable]="true" [spartan]="true" [abierta]="true">
      <p class="text-xs text-muted-foreground">{{ t('timingHint') }}</p>
      <ul class="max-h-48 divide-y divide-border overflow-y-auto" data-slot="alertas-de-fecha">
        @for (alerta of alertas().vencimientos; track alerta.id) {
          <li class="flex flex-wrap justify-between gap-3 py-2 text-sm">
            <span>{{ alerta.fecha }} · {{ alerta.nombre }}</span>
            <div class="flex flex-wrap items-center gap-2">
              <strong class="text-destructive">{{ t('shortfall') }} {{ f.money(alerta.faltante) }}</strong>
              @if (puedeVerCalendario()) {
                <a
                  hlmBtn
                  size="sm"
                  variant="outline"
                  routerLink="/calendar"
                  [queryParams]="{ vista: 'day', fecha: alerta.fechaOrigen }"
                  (click)="antesDeNavegar($event)"
                  [attr.aria-label]="t('openCalendar') + ': ' + alerta.nombre"
                  >{{ t('calendarDay') }}</a
                >
              }
            </div>
          </li>
        } @empty {
          <li class="py-2 text-xs text-muted-foreground">{{ t('noShortfalls') }}</li>
        }
      </ul>
      @if (alertas().sinFecha) {
        <p class="text-xs text-muted-foreground">{{ t('undated', { count: alertas().sinFecha }) }}</p>
      }
    </fin-seccion-del-plan>
    <fin-seccion-del-plan [titulo]="t('stress')" [plegable]="true" [spartan]="true">
      <div class="grid grid-cols-2 gap-2">
        <fin-field [label]="t('scenario')">
          <fin-select
            [ariaLabel]="t('scenario')"
            [options]="opciones()"
            [ngModel]="supuesto()"
            (ngModelChange)="elegirSupuesto($event)"
          />
        </fin-field>
        @if (supuesto() !== 'cobros') {
          <fin-field [label]="t(supuesto() === 'ingresos' ? 'percent' : 'amount')">
            <input
              hlmInput
              type="number"
              min="0"
              [max]="supuesto() === 'ingresos' ? 100 : null"
              [ngModel]="impacto()"
              (ngModelChange)="impacto.set($event)"
            />
          </fin-field>
        }
      </div>
      <p class="text-xs text-muted-foreground">{{ t('stressHint') }}</p>
      <fin-chart
        [height]="245"
        [option]="grafica()"
        [ariaLabel]="t('stress')"
        data-slot="grafica-de-estres"
        [zoomTemporal]="true"
        [zoomObjetivo]="rangoDelMes()"
        [fechaDestacada]="fechaDestacada()"
      />
      @if (mesEstres(); as m) {
        <dl class="grid grid-cols-3 gap-3 text-sm tabular-nums">
          <div>
            <dt class="text-xs text-muted-foreground">{{ i18n.t('planning.hub.base') }}</dt>
            <dd>{{ f.money(m.saldo) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">{{ t('stress') }}</dt>
            <dd>{{ f.money(m.saldoPropuesto) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">{{ i18n.t('planning.hub.difference') }}</dt>
            <dd>{{ f.money(m.saldoPropuesto - m.saldo) }}</dd>
          </div>
        </dl>
      }
    </fin-seccion-del-plan>
    <fin-seccion-del-plan [titulo]="t('history')" [plegable]="true" [spartan]="true">
      <p class="text-xs text-muted-foreground">{{ t('historyHint') }} {{ t('autoHint') }}</p>
      <div class="flex flex-wrap items-end gap-2">
        <fin-field [label]="t('snapshotName')" class="min-w-32 flex-1">
          <input
            hlmInput
            maxlength="60"
            [attr.aria-label]="t('snapshotName')"
            [ngModel]="nombre()"
            (ngModelChange)="nombre.set($event)"
          />
        </fin-field>
        <button hlmBtn type="button" [disabled]="!nombre().trim() || f.fotosDelPlan().length >= 8" (click)="capturar()">
          {{ t('snapshot') }}
        </button>
      </div>
      @if (f.fotosDelPlan().length) {
        <fin-select
          [ariaLabel]="t('snapshot')"
          [options]="fotos()"
          [ngModel]="fotoElegida()"
          (ngModelChange)="fotoElegida.set($event)"
        />
        @if (historialIncompleto()) {
          <p class="text-xs text-muted-foreground">{{ t('historyIncomplete') }}</p>
        }
        <div class="max-h-52 overflow-auto">
          <table class="w-full text-sm tabular-nums" data-slot="plan-frente-a-real">
            <thead>
              <tr class="text-xs text-muted-foreground">
                <th class="p-1 text-start">{{ i18n.t('planning.hub.month') }}</th>
                <th class="p-1 text-end">{{ t('planned') }}</th>
                <th class="p-1 text-end">{{ t('actual') }}</th>
                <th class="p-1 text-end">{{ i18n.t('planning.hub.difference') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (fila of conciliado(); track fila.mes) {
                <tr class="border-t border-border">
                  <th scope="row" class="p-1 text-start">{{ fila.mes }}</th>
                  <td class="p-1 text-end">{{ f.money(fila.previsto) }}</td>
                  <td class="p-1 text-end">{{ fila.real === null ? t('noActual') : f.money(fila.real) }}</td>
                  <td class="p-1 text-end">{{ fila.diferencia === null ? '—' : f.money(fila.diferencia) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </fin-seccion-del-plan>
  `,
})
export class SeguimientoDelPlanComponent {
  readonly meses = input.required<readonly MesDeLiquidez[]>();
  readonly disponible = input.required<number>();
  readonly mesId = input.required<string>();
  protected readonly rangoDelMes = computed(() => (this.mesId() ? contextoDelMes(this.mesId()) : null));
  protected readonly fechaDestacada = computed(() => (this.mesId() ? cierreDelMes(this.mesId()) : null));
  readonly activo = input(false);
  readonly semanaInicial = input('');
  readonly salidaAlCalendario = output<{ mes: string; semana: string }>();
  protected antesDeNavegar(evento: MouseEvent): void {
    if (evento.button === 0 && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey && !evento.altKey) {
      this.salidaAlCalendario.emit({ mes: this.mesId(), semana: this.semanaElegida() });
    }
  }
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  private readonly capacidades = inject(CAPABILITIES);
  protected readonly puedeVerCalendario = computed(() => this.capacidades.allows(P.calendario.ver));
  protected readonly semanaElegida = linkedSignal(() => {
    const mes = this.mesId();
    return this.semanaInicial().startsWith(mes + '-') ? this.semanaInicial() : '';
  });
  protected alternarSemana(fecha: string): void {
    this.semanaElegida.update((actual) => (actual === fecha ? '' : fecha));
  }
  private readonly tema = inject(ChartThemeService);
  protected readonly supuesto = linkedSignal<SupuestoDelPlan>(() => {
    this.store.organization();
    return 'ingresos';
  });
  protected readonly impacto = linkedSignal(() => (this.supuesto() === 'ingresos' ? 10 : 0));
  protected readonly nombre = linkedSignal(() => {
    this.store.organization();
    return '';
  });
  protected readonly fotoElegida = linkedSignal(() => this.f.fotosDelPlan().at(0)?.id ?? '');
  protected readonly opciones = computed(() =>
    (['ingresos', 'cobros', 'imprevisto'] as const).map((value) => ({ value, label: this.t(value) })),
  );
  protected readonly fotos = computed(() => this.f.fotosDelPlan().map((v) => ({ value: v.id, label: v.nombre })));
  protected t(clave: string, parametros?: Record<string, string | number>): string {
    return this.i18n.t('planning.health.' + clave, parametros);
  }
  protected elegirSupuesto(id: string): void {
    if (id === 'ingresos' || id === 'cobros' || id === 'imprevisto') this.supuesto.set(id);
  }
  protected readonly semanas = computed(() => {
    const i = this.meses().findIndex((m) => m.id === this.mesId());
    return cajaPorSemana(
      this.mesId(),
      this.meses()[i]?.partidas ?? [],
      this.meses()[i - 1]?.saldo ?? this.disponible(),
      this.f.hoy(),
    );
  });
  protected readonly alertas = computed(() => {
    const i = this.meses().findIndex((m) => m.id === this.mesId());
    return alertasDeVencimiento(this.meses()[i - 1]?.saldo ?? this.disponible(), this.meses()[i]?.partidas ?? []);
  });
  protected readonly estres = computed(() =>
    probarEstres(
      this.disponible(),
      this.meses(),
      this.supuesto(),
      this.mesId(),
      this.impacto(),
      this.t(this.supuesto()),
    ),
  );
  protected readonly mesEstres = computed(() => this.estres().find((m) => m.id === this.mesId()));
  protected readonly grafica = computed<ChartOption>(() => {
    const tema = this.tema.palette();
    const datos = this.estres();
    const meses = datos.map((m) => m.id);
    const puntos = (valores: readonly number[]) => puntosDelTiempo(meses, valores, this.mesId());
    return {
      ...escalaTemporalDelPlan(meses, this.store.preferences().locale, tema.muted, tema.surface),
      animation: false,
      color: [tema.muted, tema.accent],
      legend: { top: 0, textStyle: { color: tema.text } },
      grid: { top: 32, left: 8, right: 12, bottom: 36, containLabel: true },
      yAxis: { type: 'value', axisLabel: { color: tema.muted, formatter: (v: number) => this.f.compactMoney(v) } },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (valor: unknown) => {
          const monto = montoEnPunto(valor);
          return monto === null ? '-' : this.f.money(monto);
        },
      },
      series: [
        {
          name: this.i18n.t('planning.hub.base'),
          type: 'line',
          lineStyle: { type: 'dashed' },
          ...franjaDelMes(this.mesId(), tema.accent),
          data: puntos(datos.map((m) => m.saldo)),
        },
        { name: this.t('stress'), type: 'line', data: puntos(datos.map((m) => m.saldoPropuesto)) },
      ],
    };
  });
  protected capturar(): void {
    const nombre = this.nombre().trim().slice(0, 60);
    if (!nombre || this.f.fotosDelPlan().length >= 8) return;
    const foto = fotoDelPlan(crypto.randomUUID(), nombre, this.f.hoy(), this.store.baseCurrency(), this.meses());
    this.f.fotosDelPlan.update((lista) => [foto, ...lista]);
    this.nombre.set('');
  }
  private readonly versionElegida = computed(() => this.f.fotosDelPlan().find((f) => f.id === this.fotoElegida()));
  private readonly rangoCerrado = computed(() => {
    const foto = this.versionElegida();
    if (!this.activo() || !foto || foto.moneda !== this.store.baseCurrency()) return null;
    const hoy = this.f.hoy();
    const cerrados = foto.meses
      .map((x) => x.mes)
      .filter((mes) => mes < hoy.slice(0, 7))
      .sort();
    if (!cerrados.length) return null;
    const [anio, mes] = cerrados.at(-1)!.split('-').map(Number);
    const fin = new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
    return { start: cerrados[0] + '-01', end: fin };
  });
  private readonly movimientosReales = crearMovimientosDelPeriodo(this.rangoCerrado);
  protected readonly historialIncompleto = computed(
    () => this.rangoCerrado() !== null && !this.movimientosReales.completos(),
  );
  protected readonly conciliado = computed(() => {
    const foto = this.versionElegida();
    if (!foto) return [];
    const cuentas = new Set(
      this.store
        .data()
        .accounts.filter((c) => c.type !== 'credit' && c.currency === foto.moneda)
        .map((c) => c.id),
    );
    const rango = this.rangoCerrado();
    return conciliarFoto(
      foto,
      this.movimientosReales.movimientos(),
      cuentas,
      rango ?? { start: '', end: '' },
      !!rango && this.movimientosReales.completos(),
      this.f.hoy(),
    );
  });
}
