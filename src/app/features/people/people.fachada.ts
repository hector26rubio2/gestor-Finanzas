import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CompromisosService } from '@core/compromisos';
import { P, toMovement } from '@core/modelo';
import { FinanceApiClient } from '@core/api';
import { firstValueFrom } from 'rxjs';
import { CAPABILITIES, AppStore } from '@core/state';
import { I18nService } from '@core/i18n';
import { formatNumber, sumBy } from '@core/utils';
import { SIN_DATO, compactMoney, hechosConDato, marcasDeValores } from '@shared/utils';
import { ChartThemeService, barrasHorizontales } from '@ui/chart';
import { ponerAccionDeCabecera, type AccionDeCabecera } from '@shared/header-actions.service';
import { Pantalla } from '@ui/pantalla';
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
  progresoDeCuotas,
  ultimoMovimiento,
} from './dominio/deudas';
import { monedasDe, totalesEnOtrasMonedas } from './dominio/otras-monedas';
import {
  personasDeVista,
  saldoPrincipal,
  subtituloDeSaldo,
  tonoDeComportamiento,
  VistaDePersonas,
} from './dominio/personas-visuales';

const MARCAS_EN_MOVIL = 4;
const TAMANO_DE_MARCA_EN_MOVIL = 10;
const ANCHO_DE_NOMBRE_EN_MOVIL = 100;

@Injectable()
export class PeopleFachada {
  private readonly store = inject(AppStore);
  private readonly capabilities = inject(CAPABILITIES);
  readonly i18n = inject(I18nService);
  private readonly compromisos = inject(CompromisosService);
  private readonly pantalla = inject(Pantalla);
  private readonly people = inject(PeopleStore);
  private readonly api = inject(FinanceApiClient);
  readonly puedeVerMovimientos = computed(() => this.can(P.movimientos.ver));
  readonly abriendoMovimiento = signal<string | null>(null);
  readonly personas = this.people.personas;
  readonly cargando = this.people.cargando;
  readonly errorDeSaldos = this.people.errorDeSaldos;

  reintentarSaldos(): void {
    this.people.recargar();
  }
  readonly cargandoOActualizando = computed(() => this.people.cargando() || this.people.refrescando());
  readonly posicionesListas = computed(() => !this.people.cargando());
  readonly vista = signal<VistaDePersonas>('personas');
  readonly opcionesDeVista = computed<readonly SegmentedOption[]>(() => [
    { value: 'personas', label: this.i18n.t('people.kpi.count.label') },
    { value: 'entidades', label: this.i18n.t('people.entities') },
    { value: 'me-deben', label: this.i18n.t('people.kpi.owed.label') },
    { value: 'debo', label: this.i18n.t('people.column.owing') },
    { value: 'archivadas', label: this.i18n.t('people.archive.tab') },
  ]);
  readonly personasVisibles = computed(() => personasDeVista(this.people.personas(), this.vista()));

  readonly personaElegidaId = signal<string | null>(null);
  readonly personaElegida = computed(
    () => this.people.personas().find((p) => p.id === this.personaElegidaId()) ?? null,
  );
  readonly deudasDeLaElegida = computed(() => this.deudasDe(this.personaElegidaId()));
  readonly abonosDeLaElegida = computed(() =>
    this.deudasDeLaElegida()
      .flatMap((deuda) =>
        deuda.abonos.map((abono) => ({
          clave: `${deuda.id}-${abono.fecha}-${abono.monto}`,
          fecha: abono.fecha,
          concepto: this.detalleDeDeuda(deuda),
          texto: this.textoDeAbonoConMoneda(abono, deuda.moneda),
        })),
      )
      .sort((a, b) => b.fecha.localeCompare(a.fecha)),
  );

  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  readonly panelAbierto = signal(false);
  readonly cantidadDePersonas = computed(() => this.store.data().people.filter((p) => p.isActive !== false).length);
  readonly puedeCrear = computed(() => this.can(P.personas.crear));
  readonly puedeVerDeudas = computed(() => this.can(P.personas.deudas.listar));
  readonly puedeVerObligaciones = computed(() => this.can(P.personas.obligaciones.listar));
  private readonly mantenerVigente = effect(() => {
    const primera = this.personasVisibles()[0];
    const conFichaPersistente =
      this.pantalla.dispositivo() === 'escritorio' || (this.pantalla.dispositivo() === 'tableta' && this.horizontal());
    if (conFichaPersistente && !this.personaElegidaId() && primera) this.elegir(primera.id);
  });
  private readonly cabecera = ponerAccionDeCabecera(() => this.accionDeCabecera());

  constructor() {
    this.people.solicitar();
  }

  dinero(valor: number): string {
    return this.store.money(valor);
  }
  crearPersona(personKind?: 'institution'): void {
    this.store.form.set(personKind ? { kind: 'person', personKind } : { kind: 'person' });
  }
  elegir(personaId: string): void {
    this.personaElegidaId.set(personaId);
  }
  elegirEnVertical(personaId: string): void {
    this.elegir(personaId);
    this.panelAbierto.set(true);
  }
  soltar(): void {
    this.personaElegidaId.set(null);
  }
  cerrarPanel(): void {
    this.panelAbierto.set(false);
    this.soltar();
  }
  private accionDeCabecera(): AccionDeCabecera | null {
    if (!this.puedeCrear()) return null;
    const dispositivo = this.pantalla.dispositivo();
    if (dispositivo !== 'movil' && dispositivo !== 'tableta') return null;
    return {
      icono: dispositivo === 'movil' ? 'plus' : 'more',
      etiqueta: this.i18n.t('workspace.actions.more'),
      ejecutar: () => undefined,
      tour: 'personas-nueva',
      opciones: [
        { icono: 'plus', etiqueta: this.i18n.t('workspace.actions.newPerson'), ejecutar: () => this.crearPersona() },
        {
          icono: 'plus',
          etiqueta: this.i18n.t('workspace.actions.newInstitution'),
          ejecutar: () => this.crearPersona('institution'),
        },
      ],
    };
  }
  editar(personaId: string): void {
    this.store.inspect('person', personaId);
  }
  ultimoMovimientoDe(personaId: string): string {
    return ultimoMovimiento(this.deudasDe(personaId)) ?? SIN_DATO;
  }
  readonly neto = computed(() => this.peopleOwed() - this.peopleOwing());

  private can(permiso: string): boolean {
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
  detalleDeFila(persona: Person): string {
    return [
      this.tipoVisual(persona),
      persona.isActive === false ? this.i18n.t('people.archive.tab') : '',
      persona.relationship,
      this.monedasVisual(persona),
    ]
      .filter(Boolean)
      .join(' · ');
  }

  monedasVisual(persona: Person): string {
    const monedas = monedasDe(persona, this.store.baseCurrency());
    return monedas.includes('+') ? monedas : '';
  }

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
  async abrirMovimientoDePago(id: string): Promise<void> {
    if (!this.puedeVerMovimientos() || this.abriendoMovimiento()) return;
    const organizacion = this.store.organization()?.id;
    const persona = this.personaElegidaId();
    if (!organizacion) return;
    this.abriendoMovimiento.set(id);
    try {
      if (!this.store.movimiento(id)) {
        const fila = await firstValueFrom(this.api.movement(id));
        if (this.store.organization()?.id !== organizacion || this.personaElegidaId() !== persona) return;
        this.store.recordarMovimientos([toMovement(this.i18n, this.store.kindCatalog(), fila)]);
      }
      this.store.inspect('movement', id);
    } catch {
      if (this.store.organization()?.id === organizacion && this.personaElegidaId() === persona)
        this.store.toast.set(this.i18n.t('calendar.loan.paymentUnavailable'));
    } finally {
      this.abriendoMovimiento.set(null);
    }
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
  importeConMoneda(valor: number, moneda: string): string {
    return this.store.money(valor, moneda);
  }
  textoDeAbonoConMoneda(abono: AbonoDeDeuda, moneda: string): string {
    const base = `${abono.fecha} · ${this.importeConMoneda(abono.monto, moneda)}`;
    return abono.nota ? `${base} · ${abono.nota}` : base;
  }
  hechosDeDeuda(deuda: DeudaConPersona): (readonly [string, string])[] {
    return hechosConDato([
      [this.i18n.t('people.debts.column.value'), this.importeConMoneda(deuda.valor, deuda.moneda)],
      [
        this.i18n.t('people.debts.column.installment'),
        deuda.cuota === null ? SIN_DATO : this.importeConMoneda(deuda.cuota, deuda.moneda),
      ],
      [this.i18n.t('people.debts.column.installmentNumber'), this.numeroDeCuota(deuda)],
    ] as const);
  }
  progresoDe(deuda: DeudaConPersona) {
    const progreso = progresoDeCuotas(deuda);
    return progreso
      ? {
          porcentaje: progreso.porcentaje,
          texto: this.i18n.t('people.debts.installmentsPaid', { current: progreso.pagadas, total: progreso.total }),
        }
      : null;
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
  proximaCuotaDe(deuda: DeudaConPersona): string | null {
    const cuota = this.compromisos
      .todos()
      .find((c) => c.tipo === 'cuota-obligacion' && c.origenId === deuda.id && c.estado !== 'pagado');
    if (!cuota) return null;
    const fecha = new Intl.DateTimeFormat(this.store.preferences().locale, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${cuota.fecha}T12:00:00Z`));
    return cuota.monto === null ? fecha : `${fecha} · ${this.importe(cuota.monto, cuota.moneda)}`;
  }
  estadoDeDeuda(deuda: DeudaConPersona): string {
    if (deuda.reversada) return this.i18n.t('people.payment.reversed');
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
    if (!this.personasVisibles().some((p) => p.id === this.personaElegidaId())) this.personaElegidaId.set(null);
  }
  tipoVisual(persona: Person): string {
    return this.i18n.t(persona.kind === 'institution' ? 'people.kind.institution' : 'people.kind.person');
  }
  relacionVisual(persona: Person): string {
    if (this.sinSaldo(persona)) return this.i18n.t('people.noBalance');
    return this.i18n.t(
      saldoPrincipal(persona, this.vista()).tipo === 'owed' ? 'people.column.owed' : 'people.column.owing',
    );
  }
  subtituloVisual(persona: Person): string {
    const subtitulo = subtituloDeSaldo(persona, this.vista());
    if (subtitulo === 'alDia') {
      const debe = this.vista() !== 'debo' && persona.otherCurrencies?.some((s) => s.owed > 0);
      const adeudo = this.vista() !== 'me-deben' && persona.otherCurrencies?.some((s) => s.owing > 0);
      if (debe || adeudo)
        return [debe ? this.i18n.t('people.column.owed') : '', adeudo ? this.i18n.t('people.column.owing') : '']
          .filter(Boolean)
          .join(' · ');
    }
    return this.i18n.t(
      subtitulo === 'alDia'
        ? 'people.payment.alDia'
        : subtitulo === 'owed'
          ? 'people.column.owed'
          : 'people.column.owing',
    );
  }
  sinSaldo(persona: Person): boolean {
    return (
      subtituloDeSaldo(persona, this.vista()) === 'alDia' &&
      !persona.otherCurrencies?.some(
        (s) => (this.vista() !== 'debo' && s.owed > 0) || (this.vista() !== 'me-deben' && s.owing > 0),
      )
    );
  }
  otrosSaldosVisuales(persona: Person): readonly string[] {
    return (persona.otherCurrencies ?? []).flatMap((s) => [
      ...(s.owed > 0 && this.vista() !== 'debo'
        ? [this.i18n.t('people.column.owed') + ' ' + this.dineroEn(s.owed, s.currency)]
        : []),
      ...(s.owing > 0 && this.vista() !== 'me-deben'
        ? [this.i18n.t('people.column.owing') + ' ' + this.dineroEn(s.owing, s.currency)]
        : []),
    ]);
  }
  private dineroEn(valor: number, moneda: string): string {
    return this.store.money(valor, moneda);
  }
  subtituloMovil(persona: Person): string {
    const tipo = persona.isActive === false ? this.i18n.t('people.archive.tab') : this.tipoVisual(persona);
    return this.puedeVerDeudas() || this.puedeVerObligaciones()
      ? tipo + ' · ' + this.subtituloVisual(this.saldosPermitidos(persona))
      : tipo;
  }
  saldosPermitidos(persona: Person): Person {
    const owed = this.puedeVerDeudas(),
      owing = this.puedeVerObligaciones();
    return {
      ...persona,
      owed: owed ? persona.owed : 0,
      owing: owing ? persona.owing : 0,
      otherCurrencies: persona.otherCurrencies?.map((s) => ({
        ...s,
        owed: owed ? s.owed : 0,
        owing: owing ? s.owing : 0,
      })),
    };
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
    if (this.pantalla.dispositivo() === 'movil') return this.ajustarParaMovil(base, eje);
    if (this.pantalla.dispositivo() === 'tableta' && this.horizontal()) {
      return this.ajustarGraficaEnTabletaHorizontal(base, eje);
    }
    return { ...base, xAxis: { ...eje, splitNumber: 3, axisLabel: { ...eje.axisLabel, hideOverlap: true } } };
  });
  private ajustarGraficaEnTabletaHorizontal(
    base: Record<string, unknown>,
    eje: { axisLabel?: Record<string, unknown> },
  ) {
    const categorias = base['yAxis'] as { axisLabel?: Record<string, unknown> };
    const leyenda = base['legend'] as { textStyle?: Record<string, unknown> };
    const series = base['series'] as readonly { itemStyle?: Record<string, unknown> }[];
    return {
      ...base,
      grid: { left: 60, right: 16, top: 22, bottom: 24, containLabel: false, outerBoundsMode: 'none' },
      legend: {
        ...leyenda,
        type: 'plain',
        orient: 'horizontal',
        left: 'center',
        padding: 0,
        itemGap: 12,
        textStyle: { ...leyenda.textStyle, fontSize: 12 },
      },
      xAxis: {
        ...categorias,
        inverse: false,
        axisLabel: { ...categorias.axisLabel, width: 86, margin: 6, fontSize: 12, overflow: 'truncate' },
      },
      yAxis: {
        ...eje,
        splitNumber: 2,
        axisLabel: { ...eje.axisLabel, hideOverlap: true, margin: 5, fontSize: 12 },
      },
      series: series.map((serie) => ({
        ...serie,
        barMaxWidth: 18,
        itemStyle: { ...serie.itemStyle, borderRadius: [4, 4, 0, 0] },
      })),
    };
  }
  private ajustarParaMovil(base: Record<string, unknown>, eje: { axisLabel?: Record<string, unknown> }) {
    const mayor = Math.max(0, ...this.conSaldo().flatMap((persona) => [persona.owed, persona.owing]));
    const categorias = base['yAxis'] as { axisLabel?: Record<string, unknown> };
    return {
      ...base,
      grid: { ...(base['grid'] as object), right: 4 },
      xAxis: {
        ...eje,
        axisLabel: { ...eje.axisLabel, fontSize: TAMANO_DE_MARCA_EN_MOVIL },
        splitNumber: MARCAS_EN_MOVIL,
        ...marcasDeValores(0, mayor, MARCAS_EN_MOVIL),
      },
      yAxis: { ...categorias, axisLabel: { ...categorias.axisLabel, width: ANCHO_DE_NOMBRE_EN_MOVIL } },
    };
  }
  conEstado(personaId: string): boolean {
    return comportamientoDePago(this.deudasDe(personaId)).estado !== 'sinDeudas';
  }
}
