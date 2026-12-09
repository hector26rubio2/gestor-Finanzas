import { Injectable, computed, inject, signal } from '@angular/core';
import { P } from '@core/session';
import { CAPABILITIES, AppStore } from '@core/state';
import { I18nService } from '@core/i18n';
import { formatNumber, sumBy } from '@core/utils';
import { SIN_DATO, compactMoney } from '@shared/utils';
import { ChartThemeService, barrasHorizontales } from '@ui/chart';
import type { SegmentedOption } from '@ui/segmented';
import type { TonoDeEstado } from '@ui/chips';
import type { Person } from '@core/state';
import { PeopleStore } from './people.store';
import {
  AbonoDeDeuda,
  Comportamiento,
  DeudaConPersona,
  comportamientoDePago,
  masAtrasado,
  ultimoMovimiento,
} from './deudas';
import { monedasDe, totalesEnOtrasMonedas } from './otras-monedas';
import { personasDeVista, saldoPrincipal, tonoDeComportamiento, VistaDePersonas } from './personas-visuales';

@Injectable()
export class PeopleFachada {
  readonly store = inject(AppStore);
  private readonly capabilities = inject(CAPABILITIES);
  readonly i18n = inject(I18nService);
  private readonly people = inject(PeopleStore);
  readonly personas = this.people.personas;
  readonly cargando = this.people.cargando;
  readonly cargandoOActualizando = computed(() => this.people.cargando() || this.people.refrescando());
  readonly posicionesListas = computed(() => !this.people.cargando());
  readonly vista = signal<VistaDePersonas>('personas');
  readonly opcionesDeVista = computed<readonly SegmentedOption[]>(() => [
    { value: 'personas', label: this.i18n.t('people.kpi.count.label') },
    { value: 'me-deben', label: this.i18n.t('people.kpi.owed.label') },
    { value: 'debo', label: this.i18n.t('people.column.owing') },
  ]);
  readonly personasVisibles = computed(() => personasDeVista(this.people.personas(), this.vista()));

  readonly personaElegidaId = signal<string | null>(null);
  readonly personaElegida = computed(
    () => this.people.personas().find((p) => p.id === this.personaElegidaId()) ?? null,
  );
  readonly deudasDeLaElegida = computed(() => this.deudasDe(this.personaElegidaId()));

  constructor() {
    this.people.solicitar();
  }

  elegir(personaId: string): void {
    this.personaElegidaId.set(personaId);
  }
  soltar(): void {
    this.personaElegidaId.set(null);
  }
  editar(personaId: string): void {
    this.store.inspect('person', personaId);
  }
  ultimoMovimientoDe(personaId: string): string {
    return ultimoMovimiento(this.deudasDe(personaId)) ?? SIN_DATO;
  }
  readonly neto = computed(() => this.peopleOwed() - this.peopleOwing());

  readonly P = P;
  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }

  readonly peopleColumns = computed(() => [
    { key: 'name', label: this.i18n.t('people.column.name'), essential: true },
    { key: 'kind', label: this.i18n.t('people.column.kind'), facet: true, hidden: true },
    { key: 'relationship', label: this.i18n.t('people.column.relationship'), facet: true, hidden: true },
    { key: 'currency', label: this.i18n.t('people.column.currency'), hidden: true },
    { key: 'owed', label: this.i18n.t('people.column.owed'), hidden: true, numerica: true },
    { key: 'owing', label: this.i18n.t('people.column.owing'), hidden: true, numerica: true },
    { key: 'balance', label: this.i18n.t('people.column.balance'), numerica: true },
    { key: 'payment', label: this.i18n.t('people.column.payment') },
    { key: 'lastMovement', label: this.i18n.t('people.column.lastMovement') },
    { key: 'actions', label: this.i18n.t('people.column.actions'), sortable: false },
  ]);
  readonly peopleRows = computed(() =>
    this.personasVisibles().map((p) => ({
      id: p.id,
      name: p.name,
      kind: this.i18n.t(p.kind === 'institution' ? 'people.kind.institution' : 'people.kind.person'),
      relationship: p.relationship ?? SIN_DATO,
      subtitle: [p.relationship, monedasDe(p, this.store.baseCurrency())].filter(Boolean).join(' · '),
      currency: monedasDe(p, this.store.baseCurrency()),
      owed: this.numero(p.owed),
      owing: this.numero(p.owing),
      balance: this.numero(p.owed - p.owing),
      payment: this.textoDeComportamiento(comportamientoDePago(this.deudasDe(p.id))),
      lastMovement: this.ultimoMovimientoDe(p.id),
      tono: this.estadoVisual(p.id).tono,
      conEstado: this.conEstado(p.id),
      saldoNeto: p.owed - p.owing,
      saldoTexto: this.numero(p.owed - p.owing),
    })),
  );
  deudasDe(personaId: unknown): DeudaConPersona[] {
    return this.people.deudas().filter((deuda) => deuda.personaId === personaId);
  }
  textoDeAbono(abono: AbonoDeDeuda, moneda: string): string {
    const base = `${abono.fecha} · ${this.importe(abono.monto, moneda)}`;
    return abono.nota ? `${base} · ${abono.nota}` : base;
  }
  puedeAbonar(deuda: DeudaConPersona): boolean {
    return !deuda.saldada && (this.can(P.movimientos.pagos.crear) || this.can(P.movimientos.crear));
  }
  abonar(deuda: DeudaConPersona): void {
    this.store.form.set({ kind: 'debt-payment', targetId: deuda.id });
  }
  tieneDeudas = (fila: Record<string, unknown>): boolean => this.deudasDe(fila['id']).length > 0;
  etiquetaDeDeudas = (fila: Record<string, unknown>, abierto: boolean): string =>
    abierto
      ? this.i18n.t('people.table.hideDebts')
      : this.i18n.t('people.table.showDebts', { count: this.deudasDe(fila['id']).length });
  tipoDeDeuda(deuda: DeudaConPersona): string {
    return this.i18n.t(deuda.direccion === 'owed' ? 'people.column.owed' : 'people.column.owing');
  }
  detalleDeDeuda(deuda: DeudaConPersona): string {
    return deuda.tarjeta
      ? `${deuda.descripcion ?? ''} · ${deuda.tarjeta}`.replace(/^ · /, '')
      : (deuda.descripcion ?? SIN_DATO);
  }
  importe(valor: number, moneda: string): string {
    return formatNumber(valor, moneda, this.store.preferences().locale);
  }
  cuotaDe(deuda: DeudaConPersona): string {
    return deuda.cuota === null ? SIN_DATO : this.importe(deuda.cuota, deuda.moneda);
  }
  numeroDeCuota(deuda: DeudaConPersona): string {
    if (deuda.totalCuotas === null) return SIN_DATO;
    const posicion = this.i18n.t('people.debts.installmentOf', {
      current: deuda.cuotaActual ?? 1,
      total: deuda.totalCuotas,
    });
    return deuda.cuotasRestantes === null
      ? posicion
      : `${posicion} · ${this.i18n.t('people.debts.installmentsLeft', { count: deuda.cuotasRestantes })}`;
  }
  estadoDeDeuda(deuda: DeudaConPersona): string {
    return deuda.saldada
      ? this.i18n.t('people.payment.paid')
      : this.textoDeComportamiento(comportamientoDePago([deuda]));
  }
  private numero(valor: number): string {
    return formatNumber(valor, this.store.baseCurrency(), this.store.preferences().locale);
  }
  private textoDeComportamiento(comportamiento: Comportamiento): string {
    return this.i18n.t(`people.payment.${comportamiento.estado}`, { count: comportamiento.atrasadas });
  }
  private readonly temaGrafica = inject(ChartThemeService);
  private readonly conSaldo = computed(() =>
    [...this.people.personas()]
      .filter((p) => p.owed > 0 || p.owing > 0)
      .sort((a, b) => b.owed + b.owing - (a.owed + a.owing))
      .slice(0, 8),
  );
  readonly hasBalances = computed(() => this.conSaldo().length > 0);
  private readonly balancesBase = computed(() => {
    const palette = this.temaGrafica.palette();
    const personas = this.conSaldo();
    return barrasHorizontales(
      palette,
      personas.map((p) => p.name),
      [
        { nombre: this.i18n.t('people.column.owed'), valores: personas.map((p) => p.owed), color: palette.success },
        { nombre: this.i18n.t('people.column.owing'), valores: personas.map((p) => p.owing), color: palette.danger },
      ],
      (valor) => this.store.money(valor),
      (valor) => compactMoney(valor, this.store.preferences().locale),
    );
  });
  readonly otrasMonedas = computed(() => totalesEnOtrasMonedas(this.people.personas()));
  readonly peopleOwed = computed(() => sumBy(this.people.personas(), (p) => p.owed));
  readonly peopleOwing = computed(() => sumBy(this.people.personas(), (p) => p.owing));
  readonly slowestPayer = computed(() => {
    const peor = masAtrasado(this.people.deudas());
    return peor
      ? { name: peor.persona, days: peor.atrasadas, hintKey: 'people.kpi.slowest.hint.installments' }
      : { name: this.i18n.t('people.kpi.slowest.none'), days: 0, hintKey: 'people.kpi.slowest.hint.upToDate' };
  });
  cambiarVista(valor: string): void {
    this.vista.set(valor as VistaDePersonas);
  }
  relacionVisual(persona: Person): string {
    return this.i18n.t(
      saldoPrincipal(persona, this.vista()).tipo === 'owed' ? 'people.column.owed' : 'people.column.owing',
    );
  }
  importeVisual(persona: Person): string {
    return this.store.money(saldoPrincipal(persona, this.vista()).valor);
  }
  estadoVisual(personaId: string): { texto: string; tono: TonoDeEstado } {
    const estado = comportamientoDePago(this.deudasDe(personaId));
    return { texto: this.textoDeComportamiento(estado), tono: tonoDeComportamiento(estado.estado) };
  }
  readonly balancesOption = computed(() => {
    const base = this.balancesBase() as Record<string, unknown> & { xAxis: Record<string, unknown> };
    const eje = base.xAxis as { axisLabel?: Record<string, unknown> };
    return { ...base, xAxis: { ...eje, splitNumber: 3, axisLabel: { ...eje.axisLabel, hideOverlap: true } } };
  });
  conEstado(personaId: string): boolean {
    return comportamientoDePago(this.deudasDe(personaId)).estado !== 'sinDeudas';
  }
}
