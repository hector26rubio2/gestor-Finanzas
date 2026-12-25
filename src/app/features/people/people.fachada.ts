import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CompromisosService } from '@core/compromisos';
import { P, toMovement } from '@core/modelo';
import { FinanceApiClient } from '@core/api';
import { firstValueFrom } from 'rxjs';
import { CAPABILITIES, AppStore } from '@core/state';
import { I18nService } from '@core/i18n';
import { formatNumber, sumBy } from '@core/utils';
import { addDaysToIso } from '@core/utils/dates';
import { fechaCompleta } from '@shared/utils/fecha-corta';
import { SIN_DATO, hechosConDato } from '@shared/utils';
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
import { personasDeVista, subtituloDeSaldo, tonoDeComportamiento, VistaDePersonas } from './dominio/personas-visuales';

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
  readonly puedeVerDeudas = computed(() => this.can(P.personas.deudas.listar));
  readonly puedeVerObligaciones = computed(() => this.can(P.personas.obligaciones.listar));
  readonly puedeVerSaldos = computed(() => this.puedeVerDeudas() || this.puedeVerObligaciones());
  private readonly personasPermitidas = computed(() =>
    this.people.personas().map((persona) => this.saldosPermitidos(persona)),
  );
  readonly personasVisibles = computed(() => personasDeVista(this.personasPermitidas(), this.vista()));

  readonly personaElegidaId = signal<string | null>(null);
  readonly personaElegida = computed(
    () => this.personasPermitidas().find((p) => p.id === this.personaElegidaId()) ?? null,
  );
  readonly deudasDeLaElegida = computed(() => this.deudasDe(this.personaElegidaId()));
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  readonly panelAbierto = signal(false);
  readonly cantidadDePersonas = computed(() => this.store.data().people.filter((p) => p.isActive !== false).length);
  readonly puedeCrear = computed(() => this.can(P.personas.crear));
  readonly conDetalleAlLado = computed(() => {
    const dispositivo = this.pantalla.dispositivo();
    return dispositivo === 'tableta' ? this.horizontal() : dispositivo !== 'movil';
  });
  private readonly mantenerVigente = effect(() => {
    const primera = this.personasVisibles()[0];
    if (this.conDetalleAlLado() && !this.personaElegidaId() && primera) this.elegir(primera.id);
  });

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
  elegirFila(personaId: string): void {
    this.elegir(personaId);
    if (!this.conDetalleAlLado()) this.panelAbierto.set(true);
  }
  conSigno(valor: number): string {
    return (valor > 0 ? '+' : valor < 0 ? '−' : '') + this.dinero(Math.abs(valor));
  }
  private saldosPermitidos(persona: Person): Person {
    const verDeudas = this.puedeVerDeudas();
    const verObligaciones = this.puedeVerObligaciones();
    if (verDeudas && verObligaciones) return persona;
    const filtrar = <T extends { owed: number; owing: number }>(saldo: T): T => ({
      ...saldo,
      owed: verDeudas ? saldo.owed : 0,
      owing: verObligaciones ? saldo.owing : 0,
    });
    return { ...filtrar(persona), otherCurrencies: persona.otherCurrencies?.map(filtrar) };
  }
  saldoVisual(persona: Person): string {
    if (!this.puedeVerSaldos()) return '—';
    return this.conSigno(this.saldoConSigno(persona));
  }
  claseDeSaldo(persona: Person): string {
    const saldo = this.saldoConSigno(persona);
    return saldo > 0 ? 'text-success' : saldo < 0 ? 'text-destructive' : 'text-muted-foreground';
  }
  private saldoConSigno(persona: Person): number {
    if (this.vista() === 'me-deben') return persona.owed;
    if (this.vista() === 'debo') return -persona.owing;
    return persona.owed - persona.owing;
  }
  buscarPersonas(consulta: string): Person[] {
    const normalizar = (texto: string) =>
      texto
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLocaleLowerCase()
        .trim();
    const termino = normalizar(consulta);
    return this.personasVisibles().filter((persona) => !termino || normalizar(persona.name).includes(termino));
  }
  tonoDeDeuda(deuda: DeudaConPersona): TonoDeEstado {
    return deuda.saldada ? 'exito' : tonoDeComportamiento(comportamientoDePago([deuda]).estado);
  }
  readonly proximasCuotas = computed(() => {
    const hasta = addDaysToIso(this.store.hoy(), 30);
    const formato = new Intl.DateTimeFormat(this.store.preferences().locale, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
    return this.people
      .deudas()
      .filter((deuda) => !deuda.saldada)
      .flatMap((deuda) =>
        deuda.cronograma
          .filter((cuota) => cuota.estado !== 'pagado' && cuota.fecha <= hasta)
          .map((cuota) => ({ cuota, deuda })),
      )
      .sort((a, b) => a.cuota.fecha.localeCompare(b.cuota.fecha))
      .slice(0, 8)
      .map(({ cuota, deuda }) => ({
        id: cuota.id,
        personaId: deuda.personaId,
        nombre: [deuda.persona, deuda.descripcion].filter(Boolean).join(', '),
        fecha: formato.format(new Date(`${cuota.fecha}T12:00:00Z`)),
        importe: cuota.monto === null ? SIN_DATO : this.importeConMoneda(cuota.monto, cuota.moneda),
        meDebe: deuda.direccion === 'owed',
      }));
  });
  soltar(): void {
    this.personaElegidaId.set(null);
  }
  cerrarPanel(): void {
    this.panelAbierto.set(false);
    this.soltar();
  }
  editar(personaId: string): void {
    this.store.inspect('person', personaId);
  }
  ultimoMovimientoDe(personaId: string): string {
    const fecha = ultimoMovimiento(this.deudasDe(personaId));
    return fecha ? this.fechaVisible(fecha) : SIN_DATO;
  }
  fechaVisible(iso: string): string {
    return fechaCompleta(iso, this.store.preferences().locale);
  }
  readonly neto = computed(() => this.peopleOwed() - this.peopleOwing());

  private can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }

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

  deudasDe(personaId: unknown): DeudaConPersona[] {
    return this.people.deudas().filter((deuda) => deuda.personaId === personaId);
  }
  textoDeAbono(abono: AbonoDeDeuda, moneda: string): string {
    const base = `${this.fechaVisible(abono.fecha)} · ${this.importe(abono.monto, moneda)}`;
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
    const base = `${this.fechaVisible(abono.fecha)} · ${this.importeConMoneda(abono.monto, moneda)}`;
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
  private textoDeComportamiento(comportamiento: Comportamiento): string {
    const singular = comportamiento.atrasadas === 1 ? 'One' : '';
    return this.i18n.t(`people.payment.${comportamiento.estado}${singular}`, { count: comportamiento.atrasadas });
  }
  private readonly conSaldo = computed(() =>
    [...this.personasPermitidas()]
      .filter((p) => p.owed > 0 || p.owing > 0)
      .sort((a, b) => b.owed + b.owing - (a.owed + a.owing))
      .slice(0, 8),
  );
  readonly saldosPorPersona = computed(() => {
    const personas = this.conSaldo();
    const mayor = Math.max(1, ...personas.flatMap((p) => [p.owed, p.owing]));
    return personas.flatMap((p) =>
      [p.owed, -p.owing]
        .filter((valor) => valor !== 0)
        .map((valor) => ({
          clave: `${p.id}${valor < 0 ? '-' : '+'}`,
          nombre: p.name,
          valor,
          porcentaje: (Math.abs(valor) / mayor) * 100,
        })),
    );
  });
  readonly otrasMonedas = computed(() => totalesEnOtrasMonedas(this.personasPermitidas()));
  readonly peopleOwed = computed(() => sumBy(this.personasPermitidas(), (p) => p.owed));
  readonly peopleOwing = computed(() => sumBy(this.personasPermitidas(), (p) => p.owing));
  readonly slowestPayer = computed(() => {
    const peor = masAtrasado(this.people.deudas());
    return peor
      ? {
          name: peor.persona,
          days: peor.atrasadas,
          hintKey: `people.kpi.slowest.hint.installments${peor.atrasadas === 1 ? 'One' : ''}`,
        }
      : { name: this.i18n.t('people.kpi.slowest.none'), days: 0, hintKey: 'people.kpi.slowest.hint.upToDate' };
  });
  cambiarVista(valor: string): void {
    this.vista.set(valor as VistaDePersonas);
    if (!this.personasVisibles().some((p) => p.id === this.personaElegidaId())) this.personaElegidaId.set(null);
  }
  tipoVisual(persona: Person): string {
    return this.i18n.t(persona.kind === 'institution' ? 'people.kind.institution' : 'people.kind.person');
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
  estadoVisual(personaId: string): { texto: string; tono: TonoDeEstado } {
    const estado = comportamientoDePago(this.deudasDe(personaId));
    return { texto: this.textoDeComportamiento(estado), tono: tonoDeComportamiento(estado.estado) };
  }
  conEstado(personaId: string): boolean {
    return comportamientoDePago(this.deudasDe(personaId)).estado !== 'sinDeudas';
  }
}
