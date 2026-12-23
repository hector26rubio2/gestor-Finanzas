import { Component, DestroyRef, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { CardStatementTraceApi } from '@core/api/card-statement-trace.api';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { of } from 'rxjs';
import { puntualidadDeExtractos } from '../../dominio/puntualidad-de-extractos';
import { AgendaRemota } from '@core/compromisos/agenda-remota';
import { CompromisosService } from '@core/compromisos';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES, crearRecursoRemoto } from '@core/state';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ExploradorFachada } from '../../explorador.fachada';
import type { EventoDePuntualidad } from '../../dominio/matriz-puntualidad';
import { puntualidadDeObligaciones } from '../../dominio/puntualidad-de-obligaciones';
import { puntualidadDeRegistro } from '../../dominio/puntualidad-de-registro';
import { CronogramaDePuntualidadComponent } from './cronograma-de-puntualidad';
import { cohortesDeRecuperacion } from '../../dominio/cohortes-de-recuperacion';
import { GraficaDeDemoraComponent } from './grafica-de-demora';
import { MatrizDePuntualidadComponent } from './matriz-de-puntualidad';

type Modo = 'receivable' | 'payable' | 'cardStatements' | 'recording';

@Component({
  selector: 'fin-puntualidad-de-reportes',
  imports: [
    HlmTooltip,
    HlmButton,
    UiSelectComponent,
    FormsModule,
    MatrizDePuntualidadComponent,
    CronogramaDePuntualidadComponent,
    GraficaDeDemoraComponent,
  ],
  host: { class: 'block min-w-0' },
  template: `
    @if (modos().length) {
      <section class="mb-3 rounded-card border border-border bg-card p-2" data-slot="explorador-puntualidad">
        <button
          hlmBtn
          variant="ghost"
          size="sm"
          type="button"
          class="w-full justify-between pointer-coarse:min-h-11"
          [attr.aria-expanded]="abierto()"
          (click)="abierto.set(!abierto())"
        >
          {{ t('title') }} <span aria-hidden="true">{{ abierto() ? '⌃' : '⌄' }}</span>
        </button>
        @if (abierto()) {
          <div class="grid min-w-0 gap-2 p-2">
            <div class="flex flex-wrap gap-1" role="group" [attr.aria-label]="t('title')">
              @for (modo of modos(); track modo) {
                <button
                  hlmBtn
                  [variant]="actual() === modo ? 'secondary' : 'outline'"
                  size="sm"
                  type="button"
                  [attr.aria-pressed]="actual() === modo"
                  (click)="modoElegido.set(modo)"
                >
                  {{ t(modo) }}
                </button>
              }
            </div>
            <p class="text-xs text-muted-foreground">
              {{ e.etiquetaDelRango() }} · {{ t(actual() === 'recording' ? 'noteRecord' : 'notePayments') }}
            </p>
            @if (actual() === 'cardStatements') {
              <label class="text-sm font-medium" id="puntualidad-tarjeta-label">{{ t('cardStatements') }}</label>
              <fin-select
                [options]="opcionesDeTarjeta()"
                [ngModel]="tarjetaElegida()"
                (ngModelChange)="cambiarTarjeta($event)"
                [attr.aria-labelledby]="'puntualidad-tarjeta-label'"
              />
              <p class="m-0 text-xs text-muted-foreground">{{ t('statementNote') }}</p>
            }
            @if (actual() === 'payable') {
              <p class="text-xs text-muted-foreground">{{ t('cardNote') }}</p>
            }
            @if (fallo()) {
              <p role="alert" class="text-sm">{{ t('error') }}</p>
              <button
                hlmBtn
                variant="outline"
                size="sm"
                type="button"
                class="justify-self-start"
                (click)="reintentar()"
              >
                {{ e.i18n.t('reports.explorer.cartera.retry') }}
              </button>
            } @else if (!listo()) {
              <p role="status" class="text-sm">
                {{ actual() === 'recording' && e.parcial() ? e.i18n.t('reports.partialWarning') : t('loading') }}
              </p>
            } @else {
              <fin-matriz-de-puntualidad
                [eventos]="eventos()"
                [claveDeImporte]="esExtracto() ? 'minimumOutstanding' : 'amount'"
              />
              @if (actual() === 'recording' && eventos().length) {
                <fin-grafica-de-demora [eventos]="eventos()" modo="recording" />
                @if (eventosDeOcurrencia().length) {
                  <p class="m-0 text-xs font-medium text-muted-foreground">
                    {{ t('expected') }} / {{ t('effective') }}
                  </p>
                  <fin-grafica-de-demora [eventos]="eventosDeOcurrencia()" modo="occurrence" />
                }
              }
              @if (actual() !== 'recording' && eventos().length) {
                <details class="rounded-card border border-border p-2">
                  <summary class="cursor-pointer text-sm font-medium">{{ t('openTimeline') }}</summary>
                  <fin-cronograma-de-puntualidad [eventos]="eventos()" />
                </details>
              }
              @if (actual() === 'receivable') {
                <details class="rounded-card border border-border p-2">
                  <summary class="cursor-pointer text-sm font-medium">{{ t('openCohort') }}</summary>
                  <div class="my-2 grid min-w-0 gap-2">
                    <h3 class="text-sm font-semibold">{{ t('cohort') }}</h3>
                    <p class="text-xs text-muted-foreground">{{ t('cohortHint') }}</p>
                    @if (cohortes().sinCobertura) {
                      <p class="text-xs">
                        {{ e.i18n.t('reports.puntualidad.cohortMissing', { count: cohortes().sinCobertura }) }}
                      </p>
                    }
                    @if (cohortes().filas.length) {
                      <div class="max-h-60 overflow-auto" role="region" tabindex="0" [attr.aria-label]="t('cohort')">
                        <table
                          class="w-full min-w-[42rem] border-collapse text-xs tabular-nums"
                          data-slot="puntualidad-cohortes"
                        >
                          <thead class="sticky top-0 bg-card">
                            <tr class="border-b border-border">
                              <th scope="col" class="p-2 text-start">{{ t('cohortMonth') }}</th>
                              <th scope="col" class="p-2 text-end">{{ t('cohortCapital') }}</th>
                              @for (i of mesesDeCohortes(); track i) {
                                <th
                                  scope="col"
                                  class="min-w-14 p-2 text-end"
                                  [hlmTooltip]="t('sinceOpen')"
                                  tabindex="0"
                                >
                                  {{ i }}
                                </th>
                              }
                            </tr>
                          </thead>
                          <tbody>
                            @for (fila of cohortes().filas; track fila.moneda + fila.mes) {
                              <tr class="border-b border-border">
                                <th scope="row" class="p-2 text-start whitespace-nowrap">
                                  {{ fila.moneda }} {{ fila.mes }}
                                </th>
                                <td class="p-2 text-end whitespace-nowrap">{{ moneda(fila.capital, fila.moneda) }}</td>
                                @for (i of mesesDeCohortes(); track i) {
                                  @let celda = fila.valores[i];
                                  <td
                                    class="p-2 text-end"
                                    [class.bg-accent/15]="celda && celda.porcentaje > 0"
                                    [hlmTooltip]="celda ? moneda(celda.recuperado, fila.moneda) : ''"
                                    [tooltipDisabled]="!celda"
                                    [attr.tabindex]="celda ? 0 : null"
                                  >
                                    {{ celda ? porcentaje(celda.porcentaje) : '—' }}
                                  </td>
                                }
                              </tr>
                            }
                          </tbody>
                        </table>
                      </div>
                    } @else {
                      <p class="text-xs text-muted-foreground">{{ t('empty') }}</p>
                    }
                  </div>
                </details>
              }
            }
          </div>
        }
      </section>
    }
  `,
})
export class PuntualidadDeReportesComponent {
  protected readonly e = inject(ExploradorFachada);
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly agenda = inject(AgendaRemota);
  private readonly ref = inject(DestroyRef);
  private readonly obligaciones = inject(CompromisosService).obligaciones;
  private readonly apiExtractos = inject(CardStatementTraceApi);
  protected readonly opcionesDeTarjeta = computed(() =>
    this.store
      .data()
      .accounts.filter((cuenta) => cuenta.type === 'credit')
      .map((cuenta) => ({ value: cuenta.id, label: cuenta.name })),
  );
  protected readonly tarjetaElegida = linkedSignal<readonly { value: string; label: string }[], string>({
    source: this.opcionesDeTarjeta,
    computation: (tarjetas, anterior) =>
      tarjetas.some((tarjeta) => tarjeta.value === anterior?.value) ? anterior!.value : (tarjetas[0]?.value ?? ''),
  });
  private readonly extractos = crearRecursoRemoto({
    permiso: P.cuentas.extracto.ver,
    dependencia: () => this.tarjetaElegida(),
    cargar: () => (this.tarjetaElegida() ? this.apiExtractos.cardStatements(this.tarjetaElegida()) : of([])),
  });
  private readonly recurrentes = crearRecursoRemoto({
    permiso: P.calendario.recurrencias.listar,
    cargar: () => this.agenda.recurrentes(),
  });
  protected readonly abierto = signal(false);
  protected readonly modoElegido = signal<Modo>('receivable');
  protected readonly modos = computed<readonly Modo[]>(() => [
    ...(this.caps.allows(P.personas.obligaciones.listar) ? ['receivable' as const, 'payable' as const] : []),
    ...(this.caps.allows(P.cuentas.extracto.ver) ? ['cardStatements' as const] : []),
    ...(this.caps.allows(P.movimientos.ver) ? ['recording' as const] : []),
  ]);
  protected readonly actual = computed(() =>
    this.modos().includes(this.modoElegido()) ? this.modoElegido() : this.modos()[0],
  );
  protected readonly t = (clave: string) => this.e.i18n.t('reports.puntualidad.' + clave);
  private readonly esRegistro = computed(() => this.actual() === 'recording');
  protected readonly esExtracto = computed(() => this.actual() === 'cardStatements');
  protected readonly listo = computed(() =>
    this.esRegistro()
      ? this.e.completos() && !this.e.cargando()
      : this.esExtracto()
        ? this.extractos.estado() === 'listo'
        : this.obligaciones.estado() === 'listo',
  );
  protected readonly fallo = computed(() =>
    this.esRegistro()
      ? this.e.errorDeCarga()
      : this.esExtracto()
        ? this.extractos.estado() === 'error'
        : this.obligaciones.estado() === 'error',
  );

  protected readonly eventos = computed<
    readonly (EventoDePuntualidad & { ocurrido?: string | null; diasDeOcurrencia?: number | null })[]
  >(() => {
    if (!this.abierto() || !this.listo() || !this.actual()) return [];
    if (this.esRegistro()) {
      const movimientos = this.e.movimientos();
      const actuales = this.recurrentes.valor() ?? [];
      const porMovimiento = new Map(movimientos.map((m) => [m.id, m]));
      const porRecurrencia = new Map(actuales.map((r) => [r.id, r.name]));
      const ocurrenciasComprobadas = movimientos.flatMap((movimiento) =>
        movimiento.recurrenceId && movimiento.evidenciaDeRecurrencia
          ? [
              {
                movimientoId: movimiento.id,
                recurrenciaId: movimiento.recurrenceId,
                ...movimiento.evidenciaDeRecurrencia,
              },
            ]
          : [],
      );
      return puntualidadDeRegistro(
        movimientos,
        { materializadas: actuales, comprobadas: ocurrenciasComprobadas },
        this.store.hoy(),
      ).registradas.map((fila) => {
        const movimiento = porMovimiento.get(fila.movimientoId);
        const concepto =
          (fila.recurrenciaId && porRecurrencia.get(fila.recurrenciaId)) || movimiento?.category || this.t('others');
        return {
          id: fila.movimientoId,
          grupoId: fila.recurrenciaId || 'categoria:' + concepto,
          grupo: concepto,
          esperado: fila.fechaEsperada,
          efectivo: fila.fechaEfectiva,
          registrado: fila.fechaDeRegistro,
          dias: fila.diasParaRegistrar,
          ocurrido: fila.fechaOcurrida,
          diasDeOcurrencia: fila.diasDeOcurrencia,
          estado:
            fila.estado === 'efectivaFutura' ? 'futuro' : fila.diasParaRegistrar === null ? 'sinEvidencia' : 'medido',
        };
      });
    }
    const { start: desde, end: hasta } = this.e.rango();
    const alCorte = hasta < this.store.hoy() ? hasta : this.store.hoy();
    if (this.esExtracto()) {
      const tarjeta = this.tarjetaElegida();
      return puntualidadDeExtractos({
        extractos: (this.extractos.valor() ?? []).filter((extracto) => extracto.cardId === tarjeta),
        start: desde,
        end: hasta,
        asOf: alCorte,
        etiqueta: (id) =>
          this.opcionesDeTarjeta().find((opcion) => opcion.value === id)?.label ?? this.t('cardStatements'),
      });
    }
    const direccion = this.actual() === 'receivable' ? 'por-cobrar' : 'por-pagar';
    return puntualidadDeObligaciones({ obligaciones: this.obligaciones.valor() ?? [], desde, hasta, alCorte })
      .filas.filter((fila) => fila.direccion === direccion)
      .map((fila) => ({
        id: fila.id,
        grupoId: fila.contraparteId,
        grupo: fila.contraparte,
        esperado: fila.fechaPactada,
        efectivo: fila.fechaPago,
        registrado: null,
        dias: fila.diasDeAtraso,
        pendiente: fila.montoPendienteAlCorte,
        moneda: fila.moneda,
        estado: fila.estado === 'sin-evidencia' ? 'sinEvidencia' : fila.estado === 'pendiente' ? 'pendiente' : 'medido',
      }));
  });

  protected readonly eventosDeOcurrencia = computed<readonly EventoDePuntualidad[]>(() =>
    this.esRegistro()
      ? this.eventos().flatMap((evento) =>
          evento.ocurrido && evento.diasDeOcurrencia != null && evento.estado !== 'futuro'
            ? [{ ...evento, efectivo: evento.ocurrido, dias: evento.diasDeOcurrencia, estado: 'medido' as const }]
            : [],
        )
      : [],
  );

  protected readonly cohortes = computed(() => {
    if (!this.abierto() || !this.listo() || this.actual() !== 'receivable') return { filas: [], sinCobertura: 0 };
    const { start, end } = this.e.rango();
    return cohortesDeRecuperacion(
      this.obligaciones.valor() ?? [],
      start,
      end < this.store.hoy() ? end : this.store.hoy(),
    );
  });
  protected readonly mesesDeCohortes = computed(() =>
    Array.from(
      {
        length: Math.max(0, ...this.cohortes().filas.map((fila) => fila.valores.length)),
      },
      (_, i) => i,
    ),
  );
  protected moneda(importe: number, moneda: string): string {
    return new Intl.NumberFormat(this.store.preferences().locale, { style: 'currency', currency: moneda }).format(
      importe,
    );
  }
  protected porcentaje(pct: number): string {
    return new Intl.NumberFormat(this.store.preferences().locale, {
      style: 'percent',
      maximumFractionDigits: 1,
    }).format(pct / 100);
  }

  constructor() {
    effect((limpiar) => {
      const accion = this.actual();
      if (!this.abierto() || !accion) return;
      if (accion === 'recording' && !this.caps.allows(P.calendario.recurrencias.listar)) return;
      const recurso =
        accion === 'recording' ? this.recurrentes : accion === 'cardStatements' ? this.extractos : this.obligaciones;
      untracked(() => recurso.solicitar(this.ref));
      limpiar(() => untracked(() => recurso.soltar(this.ref)));
    });
  }

  protected cambiarTarjeta(valor: unknown): void {
    if (typeof valor === 'string' && this.opcionesDeTarjeta().some(({ value }) => value === valor)) {
      this.tarjetaElegida.set(valor);
    }
  }

  protected reintentar(): void {
    if (this.esRegistro()) this.e.reintentar();
    else if (this.esExtracto()) this.extractos.recargar();
    else this.obligaciones.recargar();
  }
}
