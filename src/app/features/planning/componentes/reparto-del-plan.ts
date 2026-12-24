import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { claveDeConcepto, type CardBucket } from '@core/api';
import { I18nService } from '@core/i18n';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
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
import type { Deuda } from '@shared/proyecciones';
import { distribuirBolsaMensual } from '../dominio/bolsa-mensual';
import { compararEstrategiasDeAbono } from '../dominio/comparar-estrategias-de-abono';
import { simularAbonoEnMoneda, type TarjetaDelReparto } from '../dominio/simular-extractos-de-tarjeta';
import type { MesDeLiquidez } from '../dominio/liquidez-del-plan';
import { PlanningFachada } from '../planning.fachada';
import { SeccionDelPlanComponent } from './seccion-del-plan/seccion-del-plan';

@Component({
  selector: 'fin-reparto-del-plan',
  imports: [
    ChartComponent,
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    HlmTooltip,
    SeccionDelPlanComponent,
    UiSelectComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-3.5', 'data-slot': 'reparto-del-plan' },
  template: `
    <p class="text-xs text-muted-foreground">{{ soloMetas() ? i18n.t('planning.goal.repartoMetas') : t('hint') }}</p>
    <fin-seccion-del-plan [titulo]="t('funds')" [plegable]="true" [spartan]="true" [abierta]="true">
      <div
        class="grid grid-cols-2 gap-2"
        [class]="horizontalTableta() && !soloMetas() ? 'grid-cols-3! items-end [--fin-altura-campo:2.75rem]' : ''"
        data-slot="campos-sobrante-y-abonos"
      >
        <fin-field [label]="t(horizontalTableta() ? 'bufferCompact' : 'buffer')"
          ><input
            hlmInput
            type="number"
            min="0"
            [ngModel]="borrador().colchon"
            (ngModelChange)="poner('colchon', $event)"
            [attr.aria-label]="t('buffer')"
        /></fin-field>
        <fin-field [label]="t(horizontalTableta() ? 'extraCapCompact' : 'extraCap')"
          ><input
            hlmInput
            type="number"
            min="0"
            [ngModel]="borrador().tope"
            (ngModelChange)="poner('tope', $event)"
            [attr.aria-label]="t('extraCap')"
        /></fin-field>
        @if (!soloMetas()) {
          <fin-field [label]="t(horizontalTableta() ? 'weightCompact' : 'weight')"
            ><input
              hlmInput
              type="number"
              min="0"
              max="100"
              [ngModel]="borrador().peso"
              (ngModelChange)="poner('peso', $event)"
              [attr.aria-label]="t('weight')"
              [hlmTooltip]="horizontalTableta() ? t('weight') : ''"
          /></fin-field>
        }
        <button
          hlmBtn
          type="button"
          size="sm"
          variant="outline"
          class="self-end"
          [class]="horizontalTableta() && !soloMetas() ? 'col-span-full min-h-11 justify-self-start' : ''"
          (click)="prioridad()"
        >
          {{ t(borrador().deudaPrimero ? 'debtFirst' : 'goalFirst') }}
        </button>
      </div>
    </fin-seccion-del-plan>
    <fin-seccion-del-plan [titulo]="t('goals')" [plegable]="true" [spartan]="true" [abierta]="soloMetas()">
      @for (meta of metas(); track meta.id) {
        <div
          class="grid grid-cols-2 gap-2 border-b border-border pb-2"
          [class]="
            horizontalTableta()
              ? 'grid-cols-3! items-end [--fin-altura-campo:2.75rem] [&_input[type=month]]:min-h-11 [&_[data-slot=select-trigger]]:min-h-11 [&_fin-date-field_button]:min-h-11'
              : ''
          "
          data-slot="campos-meta-reparto"
        >
          <h4 class="col-span-full text-sm font-semibold">{{ meta.nombre || t(meta.destino) }}</h4>
          <fin-field [label]="t('target')"
            ><input
              hlmInput
              type="number"
              min="0"
              [ngModel]="meta.objetivo"
              (ngModelChange)="editarMeta(meta.id, 'objetivo', $event)"
          /></fin-field>
          <fin-field [label]="t('monthly')"
            ><input
              hlmInput
              type="number"
              min="0"
              [ngModel]="meta.aporte"
              (ngModelChange)="editarMeta(meta.id, 'aporte', $event)"
          /></fin-field>
          <fin-field [label]="t('useMonth')"
            ><input hlmInput type="month" [ngModel]="meta.mesDeUso ?? ''" (ngModelChange)="fechaMeta(meta.id, $event)"
          /></fin-field>
        </div>
      }
    </fin-seccion-del-plan>
    @if (!soloMetas()) {
      <fin-seccion-del-plan [titulo]="t('oneOff')" [plegable]="true" [spartan]="true">
        <div
          class="grid grid-cols-2 gap-2"
          [class]="
            horizontalTableta()
              ? 'grid-cols-3! items-end [--fin-altura-campo:2.75rem] [&_input[type=month]]:min-h-11 [&_[data-slot=select-trigger]]:min-h-11 [&_fin-date-field_button]:min-h-11'
              : ''
          "
          data-slot="campos-abono-extraordinario"
        >
          <fin-field [label]="t('origin')">
            <fin-select
              [ariaLabel]="t('origin')"
              [options]="cuentas()"
              [ngModel]="borrador().cuenta"
              (ngModelChange)="poner('cuenta', $event)"
            />
          </fin-field>
          <fin-field [label]="t('useMonth')"
            ><input hlmInput type="month" [ngModel]="borrador().mes" (ngModelChange)="poner('mes', $event)"
          /></fin-field>
          <fin-field [label]="t('amount')"
            ><input
              hlmInput
              type="number"
              min="0"
              [ngModel]="borrador().extra"
              (ngModelChange)="poner('extra', $event)"
              [attr.aria-describedby]="faltanteEnOrigen() > 0 ? 'aviso-saldo-del-abono' : null"
          /></fin-field>
          <p class="self-end text-xs text-muted-foreground">
            {{ t('currentBalance') }}: {{ f.money(saldoEnOrigen()) }}
          </p>
        </div>
        @if (faltanteEnOrigen() > 0) {
          <p id="aviso-saldo-del-abono" class="mt-2 text-sm font-medium text-destructive" role="status">
            {{ i18n.t('planning.hub.pool.oneOffOriginShortage', { amount: f.money(faltanteEnOrigen()) }) }}
          </p>
        }
        <p class="mt-1 text-xs text-muted-foreground">{{ t('oneOffHint') }}</p>
      </fin-seccion-del-plan>
      @if (bimoneda().length) {
        <fin-seccion-del-plan [titulo]="t('dualPayment')" [plegable]="true" [spartan]="true">
          <p class="text-xs text-muted-foreground">{{ t('dualHint') }}</p>
          <div
            class="grid grid-cols-2 gap-2"
            [class]="
              horizontalTableta()
                ? 'grid-cols-3! items-end [--fin-altura-campo:2.75rem] [&_input[type=month]]:min-h-11 [&_[data-slot=select-trigger]]:min-h-11 [&_fin-date-field_button]:min-h-11'
                : ''
            "
            data-slot="abono-bimoneda"
          >
            <fin-field [label]="t('statementCurrency')">
              <fin-select
                [ariaLabel]="t('statementCurrency')"
                [options]="opcionesBimoneda()"
                [ngModel]="borrador().extracto"
                (ngModelChange)="elegirExtracto($event)"
              />
            </fin-field>
            <fin-field [label]="t('origin')">
              <fin-select
                [ariaLabel]="t('origin')"
                [options]="origenesBimoneda()"
                [ngModel]="borrador().cuentaBimoneda"
                (ngModelChange)="poner('cuentaBimoneda', $event)"
              />
            </fin-field>
            <fin-field [label]="t('amount')"
              ><input
                hlmInput
                type="number"
                min="0"
                step="0.01"
                [attr.aria-label]="t('amount')"
                [ngModel]="borrador().abonoBimoneda"
                (ngModelChange)="poner('abonoBimoneda', $event)"
            /></fin-field>
          </div>
          @if (abonoBimoneda(); as d) {
            <dl class="mt-2 grid grid-cols-2 gap-2 text-xs tabular-nums" data-slot="resultado-bimoneda">
              <div>
                <dt>{{ t('minimum') }}</dt>
                <dd class="font-semibold">{{ enMoneda(d.base.minimo) }}</dd>
              </div>
              <div>
                <dt>{{ t('debtExtra') }}</dt>
                <dd class="font-semibold" data-slot="bimoneda-aplicado">{{ enMoneda(d.propuesta.aplicado) }}</dd>
              </div>
              <div>
                <dt>{{ t('shortage') }}</dt>
                <dd class="font-semibold" data-slot="bimoneda-faltante">
                  {{ enMoneda(d.faltanteMinimos + d.faltanteAbono) }}
                </dd>
              </div>
              <div>
                <dt>{{ t('balanceAfter') }}</dt>
                <dd class="font-semibold">{{ enMoneda(d.saldoOrigen) }}</dd>
              </div>
              @if (d.siguiente && d.siguienteBase) {
                <div>
                  <dt>{{ t('nextBefore') }}</dt>
                  <dd class="font-semibold">{{ enMoneda(d.siguienteBase.minimo) }}</dd>
                </div>
                <div>
                  <dt>{{ t('nextAfter') }}</dt>
                  <dd class="font-semibold" data-slot="bimoneda-proximo">{{ enMoneda(d.siguiente.minimo) }}</dd>
                </div>
              }
            </dl>
            @if (d.base.datosIncompletos) {
              <p class="mt-1 text-xs text-muted-foreground">{{ t('unknownRate') }}</p>
            }
          } @else {
            <p class="mt-1 text-xs text-muted-foreground">{{ t('noStatement') }}</p>
          }
        </fin-seccion-del-plan>
      }
    }
    <div
      class="grid grid-cols-3 gap-3 rounded-xl border border-border bg-background/50 p-3 text-xs"
      data-slot="resumen-reparto"
    >
      <div>
        <span class="text-muted-foreground">{{ t('cash') }}</span><strong class="block tabular-nums">{{
          f.money(mes()?.caja ?? 0)
        }}</strong>
      </div>
      <div>
        <span class="text-muted-foreground">{{ t('reserved') }}</span><strong class="block tabular-nums">{{
          f.money(mes()?.reservado ?? 0)
        }}</strong>
      </div>
      <div>
        <span class="text-muted-foreground">{{ t('left') }}</span><strong class="block tabular-nums">{{
          f.money(mes()?.noAsignado ?? 0)
        }}</strong>
      </div>
    </div>
    @if (mes(); as m) {
      @if (m.faltanteObligaciones > 0 || m.debajoDelColchon > 0 || m.faltanteExtraordinario > 0) {
        <p class="my-2 text-xs font-semibold text-destructive" role="status">
          {{ t('shortage') }}:
          {{ f.money(Math.max(m.faltanteObligaciones, m.debajoDelColchon, m.faltanteExtraordinario)) }}
        </p>
      }
    }
    @if (!soloMetas() && comparaciones().length) {
      <div class="flex flex-wrap gap-2">
        <button
          hlmBtn
          type="button"
          size="sm"
          [variant]="borrador().grafica === 'deuda' ? 'secondary' : 'outline'"
          [attr.aria-pressed]="borrador().grafica === 'deuda'"
          (click)="poner('grafica', 'deuda')"
        >
          {{ t('debt') }}
        </button>
        <button
          hlmBtn
          type="button"
          size="sm"
          [variant]="borrador().grafica === 'caja' ? 'secondary' : 'outline'"
          [attr.aria-pressed]="borrador().grafica === 'caja'"
          (click)="poner('grafica', 'caja')"
        >
          {{ t('cash') }}
        </button>
      </div>
      <fin-chart
        [option]="grafica()"
        [height]="235"
        [ariaLabel]="t('title')"
        [zoomTemporal]="true"
        [zoomObjetivo]="rangoDelMes()"
        [fechaDestacada]="fechaDestacada()"
      />
      <table class="w-full text-xs tabular-nums" data-slot="estrategias-de-abono">
        <thead>
          <tr class="text-muted-foreground">
            <th class="p-1 text-start">{{ t('strategy') }}</th>
            <th class="p-1 text-end">{{ t('interest') }}</th>
            <th class="p-1 text-end">{{ t('saved') }}</th>
            <th class="p-1 text-end">{{ t('minCash') }}</th>
            <th class="p-1 text-end">{{ t('finish') }}</th>
          </tr>
        </thead>
        <tbody>
          @for (fila of comparaciones(); track fila.id) {
            <tr class="border-t border-border">
              <th scope="row" class="p-1 text-start">{{ t(fila.id) }}</th>
              <td class="p-1 text-end">{{ f.money(fila.interes) }}</td>
              <td class="p-1 text-end">{{ f.money(fila.ahorro) }}</td>
              <td class="p-1 text-end" [class.text-destructive]="fila.piso < borrador().colchon">
                {{ f.money(fila.piso) }}
              </td>
              <td class="p-1 text-end">
                {{ fila.mesSinDeudas === null ? t('later') : meses()[fila.mesSinDeudas].id }}
              </td>
            </tr>
          }
        </tbody>
      </table>
      <p class="mt-1 text-xs text-muted-foreground">{{ t('estimate') }}</p>
      <fin-seccion-del-plan [titulo]="t('cardDetail')" [plegable]="true" [spartan]="true">
        <fin-field [label]="t('strategy')">
          <fin-select
            [ariaLabel]="t('strategy')"
            [options]="estrategias()"
            [ngModel]="borrador().estrategia"
            (ngModelChange)="poner('estrategia', $event)"
          />
        </fin-field>
        <ul class="mt-2 divide-y divide-border text-xs" data-slot="abonos-por-tarjeta">
          @for (fila of detalleDelMes(); track fila.id) {
            <li class="py-2">
              <h4 class="font-semibold">{{ fila.nombre }}</h4>
              <div class="mt-1 grid grid-cols-2 gap-x-2 gap-y-1 tabular-nums">
                <span>{{ t('minimum') }}: {{ f.money(fila.actual.minimo) }}</span>
                <span>{{ t('interest') }}: {{ f.money(fila.actual.intereses) }}</span>
                <span>{{ t('debtExtra') }}: {{ f.money(fila.actual.aplicado) }}</span>
                @if (fila.siguiente; as siguiente) {
                  <span>{{ t('nextStatement') }}: {{ f.money(siguiente.minimo) }}</span>
                }
              </div>
              @if (fila.actual.datosIncompletos) {
                <p class="mt-1 text-xs text-muted-foreground">{{ t('unknownRate') }}</p>
              }
              @if (fila.actual.sinAplicar > 0) {
                <p class="mt-1 text-xs text-muted-foreground">
                  {{ t('unapplied') }}: {{ f.money(fila.actual.sinAplicar) }}
                </p>
              }
              @if (fila.actual.reparto.length) {
                <ul class="mt-1 list-disc space-y-1 ps-4">
                  @for (parte of fila.actual.reparto; track parte.concepto) {
                    <li>{{ concepto(parte.concepto) }}: {{ f.money(parte.aplicado) }}</li>
                  }
                </ul>
              }
            </li>
          } @empty {
            <li class="py-2 text-muted-foreground">{{ t('noStatement') }}</li>
          }
        </ul>
      </fin-seccion-del-plan>
    }
    <fin-seccion-del-plan [titulo]="t('months')" [plegable]="true" [spartan]="true">
      <div class="max-h-64 overflow-auto">
        <table class="w-full text-xs tabular-nums">
          <thead>
            <tr class="text-muted-foreground">
              <th class="p-1 text-start">{{ t('useMonth') }}</th>
              <th class="p-1 text-end">{{ t('freeMonth') }}</th>
              <th class="p-1 text-end">{{ t('debtExtra') }}</th>
              <th class="p-1 text-end">{{ t('reserved') }}</th>
              <th class="p-1 text-end">{{ t('shortage') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (fila of bolsa(); track fila.id) {
              <tr class="border-t border-border">
                <th scope="row" class="p-1 text-start">{{ fila.id }}</th>
                <td class="p-1 text-end">{{ f.money(fila.sobrante) }}</td>
                <td class="p-1 text-end">{{ f.money(fila.abono + fila.extraordinario) }}</td>
                <td class="p-1 text-end">{{ f.money(fila.reservado) }}</td>
                <td class="p-1 text-end">{{ f.money(faltantes(fila)) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </fin-seccion-del-plan>
  `,
})
export class RepartoDelPlanComponent {
  readonly meses = input.required<readonly MesDeLiquidez[]>();
  readonly disponible = input.required<number>();
  readonly deudas = input.required<readonly Deuda[]>();
  readonly tarjetas = input<readonly TarjetaDelReparto[]>([]);
  readonly bimoneda = input<readonly TarjetaDelReparto[]>([]);
  readonly mesId = input('');
  protected readonly rangoDelMes = computed(() => (this.mesId() ? contextoDelMes(this.mesId()) : null));
  protected readonly fechaDestacada = computed(() => (this.mesId() ? cierreDelMes(this.mesId()) : null));
  readonly soloMetas = input(false);
  readonly horizontalTableta = input(false);
  protected readonly Math = Math;
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  private readonly tema = inject(ChartThemeService);
  protected readonly borrador = this.f.borradorReparto;
  protected readonly metas = this.f.metasReparto;
  private readonly cuentasDisponibles = computed(() => this.f.cuentasDeCaja());
  protected readonly cuentas = computed(() => [
    { value: '', label: this.t('none') },
    ...this.cuentasDisponibles().map((c) => ({ value: c.id, label: c.name })),
  ]);
  protected readonly saldoEnOrigen = computed(() => {
    const cuenta = this.cuentasDisponibles().find((c) => c.id === this.borrador().cuenta);
    return cuenta ? Math.max(0, this.f.saldoDeCuenta(cuenta)) : 0;
  });
  protected readonly faltanteEnOrigen = computed(() => {
    const { cuenta, extra } = this.borrador();
    if (!this.cuentasDisponibles().some((origen) => origen.id === cuenta) || !Number.isFinite(extra)) return 0;
    return Math.max(0, extra - this.saldoEnOrigen());
  });
  protected readonly bolsa = computed(() => {
    const b = this.borrador();
    return distribuirBolsaMensual(this.disponible(), this.meses(), {
      colchon: b.colchon,
      desdeMes: this.f.mesInicialDePropuesta(),
      topeAbono: b.tope,
      deudaPrimero: b.deudaPrimero,
      metas: this.metas(),
      extraordinario:
        !this.soloMetas() && b.mes && b.cuenta
          ? { mes: b.mes, monto: b.extra, disponibleEnOrigen: this.saldoEnOrigen() }
          : undefined,
    });
  });
  protected readonly mesElegido = linkedSignal(() => this.mesId() || this.meses()[0]?.id || '');
  protected readonly mes = computed(() => this.bolsa().find((m) => m.id === this.mesElegido()) ?? this.bolsa()[0]);
  protected readonly comparaciones = computed(() => {
    let acumulado = 0;
    const bolsa = this.bolsa();
    const saldos = bolsa.map((b) => {
      acumulado += b.abono + b.extraordinario;
      return b.caja + acumulado;
    });
    return compararEstrategiasDeAbono(
      this.deudas(),
      saldos,
      bolsa.map((b) => b.abono + b.extraordinario),
      this.borrador().peso,
      this.meses().map((m) => m.id),
      this.tarjetas(),
    );
  });
  protected readonly estrategias = computed(() =>
    this.comparaciones().map((e) => ({ value: e.id, label: this.t(e.id) })),
  );
  protected readonly detalleDelMes = computed(() => {
    const id = this.mes()?.id;
    const i = this.meses().findIndex((m) => m.id === id);
    const alternativa = this.comparaciones().find((e) => e.id === this.borrador().estrategia);
    return (alternativa?.detalle ?? []).flatMap((t) => {
      const actual = t.extractos[i - t.inicio];
      return actual ? [{ id: t.id, nombre: t.nombre, actual, siguiente: t.extractos[i - t.inicio + 1] }] : [];
    });
  });
  protected concepto(concepto: CardBucket): string {
    return this.i18n.t('card.bucket.' + (claveDeConcepto(concepto) ?? 'fees'));
  }
  protected readonly opcionesBimoneda = computed(() => [
    { value: '', label: this.t('none') },
    ...this.bimoneda().map((t) => ({ value: t.id, label: t.nombre + ' · ' + t.moneda })),
  ]);
  private readonly extractoElegido = computed(() => this.bimoneda().find((t) => t.id === this.borrador().extracto));
  private readonly cuentasBimoneda = computed(() => {
    const moneda = this.extractoElegido()?.moneda;
    return moneda ? this.f.cuentasDeCaja(moneda) : [];
  });
  protected readonly origenesBimoneda = computed(() => [
    { value: '', label: this.t('none') },
    ...this.cuentasBimoneda().map((c) => ({ value: c.id, label: c.name })),
  ]);
  protected elegirExtracto(id: string): void {
    this.borrador.update((anterior) => ({ ...anterior, extracto: id, cuentaBimoneda: '' }));
  }
  protected readonly abonoBimoneda = computed(() => {
    const tarjeta = this.extractoElegido();
    if (!tarjeta) return null;
    const borrador = this.borrador();
    const cuenta = this.cuentasBimoneda().find((c) => c.id === borrador.cuentaBimoneda);
    return simularAbonoEnMoneda(
      tarjeta,
      this.meses().map((m) => m.id),
      this.mesElegido(),
      borrador.abonoBimoneda,
      cuenta ? { moneda: cuenta.currency, disponible: this.f.saldoDeCuenta(cuenta) } : undefined,
    );
  });
  protected enMoneda(monto: number): string {
    return new Intl.NumberFormat(this.f.locale(), {
      style: 'currency',
      currency: this.extractoElegido()?.moneda ?? this.f.monedaBase(),
      currencyDisplay: 'symbol',
    }).format(monto);
  }

  protected readonly grafica = computed<ChartOption>(() => {
    const tema = this.tema.palette();
    const esDeuda = this.borrador().grafica === 'deuda';
    const escenarios = this.comparaciones();
    const meses = this.meses().map((m) => m.id);
    const puntos = (valores: readonly number[]) => puntosDelTiempo(meses, valores, this.mesId());
    return {
      ...escalaTemporalDelPlan(meses, this.f.locale(), tema.muted, tema.surface),
      animation: false,
      color: [tema.muted, tema.accent, tema.danger, tema.line],
      grid: { top: 38, left: 12, right: 12, bottom: 36, containLabel: true },
      legend: { top: 0, textStyle: { color: tema.text } },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (valor: unknown) => {
          const monto = montoEnPunto(valor);
          return monto === null ? '-' : this.f.money(monto);
        },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: tema.muted, formatter: (valor: number) => this.f.compactMoney(valor) },
      },
      series: [
        {
          name: this.i18n.t('planning.hub.base'),
          type: 'line',
          lineStyle: { type: 'dashed' },
          ...franjaDelMes(this.mesId(), tema.accent),
          data: puntos(esDeuda ? (escenarios[0]?.basePorMes ?? []) : this.meses().map((m) => m.saldo)),
        },
        ...escenarios.map((e) => ({
          name: this.t(e.id),
          type: 'line' as const,
          data: puntos(esDeuda ? e.saldoPorMes : e.liquidez),
        })),
      ],
    };
  });
  protected t(clave: string): string {
    return this.i18n.t('planning.hub.pool.' + clave);
  }
  protected poner<K extends keyof ReturnType<typeof this.borrador>>(
    clave: K,
    valor: ReturnType<typeof this.borrador>[K],
  ): void {
    this.borrador.update((b) => ({ ...b, [clave]: valor }));
  }
  protected prioridad(): void {
    this.poner('deudaPrimero', !this.borrador().deudaPrimero);
  }
  protected editarMeta(id: string, campo: 'objetivo' | 'aporte', monto: number): void {
    this.metas.update((metas) => metas.map((m) => (m.id === id ? { ...m, [campo]: monto } : m)));
  }
  protected fechaMeta(id: string, mes: string): void {
    this.metas.update((metas) => metas.map((m) => (m.id === id ? { ...m, mesDeUso: mes || undefined } : m)));
  }
  protected faltantes(fila: ReturnType<typeof distribuirBolsaMensual>[number]): number {
    return (
      Math.max(fila.faltanteObligaciones, fila.debajoDelColchon) +
      fila.faltanteAbono +
      fila.faltanteExtraordinario +
      fila.aportes.reduce((total, p) => total + p.faltante, 0)
    );
  }
}
