import { Injectable, inject, computed, signal, effect, untracked } from '@angular/core';
import { cuotasSegunMovimientos } from '@features/planning/dominio/cuotas-de-tarjeta-del-plan';
import { aplicarSiVigente, crearUltimaPeticion } from '@features/accounts/dominio/ultima-peticion';
import { traerMovimientosDeTarjetas } from '@shared/tarjetas';
import { ordenarAgenda, presentacionDeEntrada } from './dominio/agenda';

import { OBLIGATION_DIRECTION } from '@core/api/obligations.api';
import { obligacionSaldada } from '@core/compromisos/cuota-de-obligacion';
import { fechaDeHoy } from './dominio/fecha-de-hoy';
import { esFechaOcurridaValida, esOcurrenciaConfirmable } from './dominio/fecha-de-ocurrencia';
import { firstValueFrom } from 'rxjs';
import { ApiProjectedOccurrence, ApiRecurrence, ApiWritesBus, FinanceApiClient } from '@core/api';
import {
  AgendaRemota,
  type Compromiso,
  CompromisosService,
  moraDePrestamo,
  proximoVencimientoSinPagar,
} from '@core/compromisos';
import { P, toMovement } from '@core/modelo';
import { CAPABILITIES, AppStore, montoConSigno, type Account, type Movement, type TipoDeEntidad } from '@core/state';
import { sincronizarConLaUrl } from '@core/utils/url-state';
import { I18nService } from '@core/i18n';
import { CompromisoPresentado, PresentadorDeCompromisos } from '@shared/compromisos';
import { chipDeFecha } from '@shared/movement-form/chips-de-fecha';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { Pantalla } from '@ui/pantalla';
import { MovementsBookService, claseDeMovimiento } from '@shared/movements';
import {
  Rango,
  crearHistoriaDeFlujo,
  crearMovimientosDelPeriodo,
  crearResumenDelAnio,
  rangosMensuales,
} from '@shared/historia';
import { cardDues, creditCards } from '@features/accounts/dominio/card-insights';
import { type FechaDeTarjeta, fechasDeTarjeta } from '@core/compromisos';
import { resumenDelDia } from './dominio/resumen-del-dia';
import { franjasDelDia, horasVisibles } from './dominio/franjas-horarias';
import { type RangoDeFechas, enRango, rangoSiguiente, rangoVisible, tituloDeRango } from './dominio/periodos';
import { efectoEnElDisponible, inicioDeLaProyeccion, saldosProyectados } from './dominio/saldo-proyectado';
import { TonoDeEstado } from '@ui/chips';
import {
  ConteoDeDia,
  conteoDeMovimientos,
  EstadoDeObligacion,
  PuntoMovil,
  TipoDeObligacion,
  estadoDeObligacion,
  puntosMovilesDelDia,
} from './dominio/obligaciones';

const PUNTO_MOVIL_COLOR: Readonly<Record<PuntoMovil, string>> = {
  movimiento: 'bg-primary',
  vencimiento: 'border-[1.5px] border-warning bg-transparent',
};

const TONO_DE_ESTADO: Readonly<Record<EstadoDeObligacion, TonoDeEstado>> = {
  vencida: 'peligro',
  pendiente: 'aviso',
  programado: 'info',
};

export type EntradaDeAgenda =
  | { tipo: 'recurrente'; fecha: string; item: ApiProjectedOccurrence }
  | { tipo: 'vencimiento'; fecha: string; vencimiento: ReturnType<typeof cardDues>[number] }
  | { tipo: 'cuota'; fecha: string; cuota: CompromisoPresentado }
  | { tipo: 'movimiento'; fecha: string; movimiento: Movement };

const MESES_DE_CUOTAS = 12;

function mesesEntre(desde: string, hasta: string): number {
  const [anio, mes] = desde.split('-').map(Number);
  const [anioFinal, mesFinal] = hasta.split('-').map(Number);
  return (anioFinal - anio) * 12 + mesFinal - mes;
}

@Injectable()
export class CalendarFachada {
  private readonly store = inject(AppStore);
  private readonly pantalla = inject(Pantalla);
  readonly i18n = inject(I18nService);
  private readonly capabilities = inject(CAPABILITIES);
  private api = inject(FinanceApiClient);
  private readonly movementsBook = inject(MovementsBookService);
  private readonly compromisos = inject(CompromisosService);
  private readonly agenda = inject(AgendaRemota);
  private readonly presentador = inject(PresentadorDeCompromisos);
  readonly P = P;

  numeroDelDia(day: { iso: string }): string {
    if (day.iso === this.store.selectedCalendarDate()) return 'bg-primary font-bold text-primary-foreground';
    if (day.iso === this.store.hoy()) return 'font-bold text-primary ring-2 ring-inset ring-primary';
    return '';
  }
  clasePuntoMovil(punto: PuntoMovil): string {
    return PUNTO_MOVIL_COLOR[punto];
  }
  presentacionDe(entrada: EntradaDeAgenda) {
    return presentacionDeEntrada(
      entrada.tipo,
      entrada.tipo === 'movimiento' ? claseDeMovimiento(entrada.movimiento) : undefined,
    );
  }
  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }

  readonly projectedOccurrences = signal<readonly ApiProjectedOccurrence[]>([]);
  readonly recurrences = signal<readonly ApiRecurrence[]>([]);
  readonly recurrentesDesactivados = signal<readonly ApiRecurrence[]>([]);
  readonly week = computed(() => [
    this.i18n.t('calendar.weekday.mon'),
    this.i18n.t('calendar.weekday.tue'),
    this.i18n.t('calendar.weekday.wed'),
    this.i18n.t('calendar.weekday.thu'),
    this.i18n.t('calendar.weekday.fri'),
    this.i18n.t('calendar.weekday.sat'),
    this.i18n.t('calendar.weekday.sun'),
  ]);
  readonly locale = computed(() => this.store.preferences().locale);
  readonly fechaElegida = computed(() => this.store.selectedCalendarDate());
  readonly hoy = computed(() => this.store.hoy());
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  readonly hojaDeVista = signal(false);
  readonly viendoRecurrentes = signal(false);
  readonly otraFecha = signal(false);
  readonly chipActivo = computed(() =>
    this.otraFecha() || chipDeFecha(this.fechaElegida(), this.hoy()) !== 'hoy' ? 'otra' : 'hoy',
  );
  readonly resumenDelDiaElegido = computed(() => resumenDelDia(this.movimientosDelDiaElegido()));
  readonly resumenDelPeriodo = computed(() =>
    resumenDelDia(
      this.visibleCalendarDays()
        .filter((dia) => this.calendarView() !== 'month' || dia.current)
        .flatMap((dia) => this.store.dayMoves(dia.iso)),
    ),
  );
  readonly saldoDelDiaElegido = computed(() => this.saldoProyectado(this.fechaElegida()));
  readonly saldoAlCierre = computed(() => {
    const iso = this.calendarDays()
      .filter((dia) => dia.current)
      .at(-1)?.iso;
    const saldo = iso ? this.saldoProyectado(iso) : null;
    return iso && saldo !== null ? { iso, saldo } : null;
  });
  readonly proximosSieteDias = computed(() =>
    this.presentador.presentarTodos(this.compromisos.proximos(7).map((item) => this.conCuotaDelMes(item))),
  );
  importeConSigno(valor: number, moneda?: string): { valor: string; clase: string } {
    const texto = this.dinero(Math.abs(valor), moneda);
    if (!valor) return { valor: texto, clase: '' };
    return valor > 0
      ? { valor: `+${texto}`, clase: 'text-success' }
      : { valor: `−${texto}`, clase: 'text-destructive' };
  }
  importeDeOcurrencia(item: ApiProjectedOccurrence): { valor: string; clase: string } {
    const plantilla = this.recurrences().find((recurrente) => recurrente.id === item.recurrence.id)?.movementTemplate;
    return this.importeSegunPlantilla(plantilla ?? null, item.amount);
  }
  importeDeRecurrente(recurrente: ApiRecurrence): { valor: string; clase: string } {
    return this.importeSegunPlantilla(recurrente.movementTemplate, recurrente.amount);
  }
  private importeSegunPlantilla(plantilla: number | null, { amount, currency }: ApiRecurrence['amount']) {
    const efecto = efectoEnElDisponible(plantilla, Number(amount));
    return efecto
      ? this.importeConSigno(efecto, currency)
      : { valor: this.dinero(Number(amount), currency), clase: '' };
  }
  cuentaDeRecurrente(recurrente: ApiRecurrence): string | null {
    const id = recurrente.sourceAccount ?? recurrente.destinationAccount;
    return id ? (this.store.account(id)?.name ?? null) : null;
  }
  fechasProyectadasDe(recurrenteId: string): readonly string[] {
    return this.projectedOccurrences()
      .filter((item) => item.recurrence.id === recurrenteId && item.occurrence >= this.hoy())
      .map((item) => item.occurrence)
      .sort()
      .slice(0, 3);
  }
  diaConNombre(iso: string): string {
    return new Intl.DateTimeFormat(this.locale(), {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${iso}T00:00:00Z`));
  }
  dinero(valor: number, moneda?: string): string {
    return this.store.money(valor, moneda);
  }
  montoDelDia(movimiento: Movement) {
    return montoConSigno(movimiento, (valor) => this.dinero(valor), 'flujo');
  }
  movimientosDe(iso: string) {
    return this.store.dayMoves(iso);
  }
  inspeccionar(tipo: TipoDeEntidad, id: string): void {
    const esTarjetaEnTableta =
      tipo === 'account' && this.pantalla.dispositivo() === 'tableta' && this.store.account(id)?.type === 'credit';
    this.store.inspect(esTarjetaEnTableta ? 'card' : tipo, id);
  }
  saldoDe(cuenta: Account) {
    return this.store.balance(cuenta);
  }
  private readonly escrituras = inject(ApiWritesBus);
  private readonly movimientosDeTarjetas = signal<readonly Movement[]>([]);
  private readonly ultimaPeticionDeTarjetas = crearUltimaPeticion();
  private readonly idsDeTarjetas = computed(() =>
    creditCards(this.store.data().accounts)
      .map((tarjeta) => tarjeta.id)
      .join(),
  );
  private readonly cuotasPorTarjeta = computed(
    () =>
      new Map(
        creditCards(this.store.data().accounts).map((tarjeta) => [
          tarjeta.id,
          cuotasSegunMovimientos(
            tarjeta,
            this.movimientosDeTarjetas(),
            this.store.hoy(),
            this.store.deudaDe(tarjeta),
            MESES_DE_CUOTAS,
          ),
        ]),
      ),
  );
  private cargarMovimientosDeTarjetas(): void {
    const ids = this.idsDeTarjetas().split(',').filter(Boolean);
    this.escrituras.version();
    const catalogo = this.store.kindCatalog();
    if (!this.can(P.movimientos.ver)) return;
    untracked(() => {
      void aplicarSiVigente(
        traerMovimientosDeTarjetas(this.api, this.i18n, catalogo, ids),
        this.ultimaPeticionDeTarjetas.iniciar(),
        (movimientos) => this.movimientosDeTarjetas.set(movimientos),
        () => this.movimientosDeTarjetas.set([]),
      );
    });
  }
  private conCuotaDelMes(compromiso: Compromiso): Compromiso {
    if (compromiso.tipo !== 'pago-tarjeta' || compromiso.monto === null) return compromiso;
    const cuotas = this.cuotasPorTarjeta().get(compromiso.origenId);
    const proximo = this.vencimientos().find((item) => item.account.id === compromiso.origenId);
    if (!cuotas || !proximo) return compromiso;
    const cuota = cuotas[mesesEntre(proximo.date, compromiso.fecha)];
    return { ...compromiso, monto: cuota ? Math.min(cuota, compromiso.monto) : null };
  }

  constructor() {
    this.compromisos.solicitar();
    effect(() => this.cargarMovimientosDeTarjetas());
    ponerAccionDeCabecera(() =>
      this.pantalla.dispositivo() === 'movil'
        ? {
            icono: 'calendar',
            etiqueta: this.i18n.t('calendar.nav.goToDate'),
            ejecutar: () => this.hojaDeVista.set(true),
          }
        : null,
    );
  }

  irAHoyMovil(): void {
    this.otraFecha.set(false);
    this.goCalendarToday();
    this.hojaDeVista.set(false);
  }
  private readonly fechaInicial = new Date(`${this.store.selectedCalendarDate()}T00:00:00Z`);
  readonly calendarYear = signal(this.fechaInicial.getUTCFullYear());
  readonly calendarMonth = signal(this.fechaInicial.getUTCMonth());
  readonly calendarViews = computed(() =>
    (['day', 'week', 'month', 'year'] as const).map((value) => ({
      value,
      label: this.i18n.t(`calendar.view.${value}`),
    })),
  );
  private readonly vistaInicial = 'month';
  readonly calendarView = signal<'day' | 'week' | 'month' | 'year'>(this.vistaInicial);
  private readonly urlDelCalendario = sincronizarConLaUrl('vista', this.calendarView, this.vistaInicial, (v) =>
    ['day', 'week', 'month', 'year'].includes(v),
  );
  readonly calendarMonths = computed(() =>
    Array.from({ length: 12 }, (_, value) => ({
      value,
      label: new Intl.DateTimeFormat(this.locale(), { month: 'long', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2026, value, 1)),
      ),
    })),
  );
  static readonly DIAS_GRID_MAX = 42;

  readonly calendarDays = computed(() => {
    const year = this.calendarYear();
    const month = this.calendarMonth();
    const first = new Date(Date.UTC(year, month, 1));
    const offset = (first.getUTCDay() + 6) % 7;
    return Array.from({ length: CalendarFachada.DIAS_GRID_MAX }, (_, index) => {
      const date = new Date(Date.UTC(year, month, index - offset + 1));
      const iso = date.toISOString().slice(0, 10);
      return {
        iso,
        day: date.getUTCDate(),
        current: date.getUTCMonth() === month,
        label: new Intl.DateTimeFormat(this.locale(), { dateStyle: 'full', timeZone: 'UTC' }).format(date),
      };
    });
  });
  private readonly rangoAnual = computed<Rango>(() => ({
    start: `${this.calendarYear()}-01-01`,
    end: `${this.calendarYear()}-12-31`,
  }));
  private readonly resumenAnual = crearResumenDelAnio(
    computed(() => (this.calendarView() === 'year' ? this.rangoAnual() : null)),
  );
  private readonly historiaDelAnio = crearHistoriaDeFlujo(
    computed(() => (this.calendarView() === 'year' ? rangosMensuales(12, `${this.calendarYear()}-12-15`) : [])),
  );
  readonly flujoDelAnio = computed(() => {
    const meses = this.historiaDelAnio();
    return meses.length && meses.every((mes) => mes.movs === null) ? meses : null;
  });
  readonly falloElAnio = this.resumenAnual.fallo;
  private readonly rangoVisible = computed<Rango | null>(() => {
    if (this.calendarView() === 'year') return null;
    const days = this.calendarDays();
    return { start: days[0].iso, end: days[days.length - 1].iso };
  });
  private readonly delRango = crearMovimientosDelPeriodo(this.rangoVisible);
  private readonly proyeccionCargando = signal(true);
  private solicitudDeProyeccion = 0;
  readonly cargandoRango = computed(() => this.delRango.cargando() || this.resumenAnual.cargando());
  readonly visibleCalendarDays = computed(() => {
    const view = this.calendarView();
    const days = this.calendarDays();
    if (view === 'month') return days;
    const selected = this.store.selectedCalendarDate();
    const selectedIndex = Math.max(
      0,
      days.findIndex((day) => day.iso === selected),
    );
    if (view === 'day') return days.slice(selectedIndex, selectedIndex + 1);
    const weekStart = Math.floor(selectedIndex / 7) * 7;
    return days.slice(weekStart, weekStart + 7);
  });
  private readonly fechasDeTarjetas = computed(() => {
    const dias = this.calendarDays();
    return fechasDeTarjeta(creditCards(this.store.data().accounts), {
      desde: dias[0].iso,
      hasta: dias[dias.length - 1].iso,
    });
  });
  private readonly conteosPorDia = computed(() => {
    const previstos = new Map<string, number>();
    for (const item of this.projectedOccurrences())
      previstos.set(item.occurrence, (previstos.get(item.occurrence) ?? 0) + 1);
    const cuotas = new Map<string, number>();
    for (const compromiso of this.compromisos.todos())
      if (compromiso.tipo === 'cuota-obligacion' && compromiso.estado !== 'pagado')
        cuotas.set(compromiso.fecha, (cuotas.get(compromiso.fecha) ?? 0) + 1);
    return new Map(
      this.calendarDays().map((dia) => {
        const movimientos = this.store.dayMoves(dia.iso);
        const conteo: ConteoDeDia = {
          ...conteoDeMovimientos(movimientos),
          tarjetas: this.tarjetasDelDia(dia.iso).length,
          previstos: (previstos.get(dia.iso) ?? 0) + (cuotas.get(dia.iso) ?? 0),
        };
        return [dia.iso, { conteo, movimientos: movimientos.length }] as const;
      }),
    );
  });
  vencimientosDelDia(iso: string): number {
    const conteo = this.conteosPorDia().get(iso)?.conteo;
    return conteo ? conteo.tarjetas + conteo.previstos : 0;
  }
  puntosMovilesDe(iso: string): readonly PuntoMovil[] {
    return puntosMovilesDelDia({
      movimientos: this.conteosPorDia().get(iso)?.movimientos ?? 0,
      vencimientos: this.vencimientosDelDia(iso),
    });
  }
  etiquetaDelDia(day: { iso: string; label: string }): string {
    const movimientos = this.conteosPorDia().get(day.iso)?.movimientos ?? 0;
    const vencimientos = this.vencimientosDelDia(day.iso);
    return this.i18n.t(vencimientos > 0 ? 'calendar.day.ariaLabelDues' : 'calendar.day.ariaLabel', {
      label: day.label,
      count: movimientos,
      dues: vencimientos,
    });
  }
  estadoDe(fecha: string, tipo: TipoDeObligacion): EstadoDeObligacion {
    return estadoDeObligacion(fecha, this.store.hoy(), tipo);
  }
  tonoDeEstado(estado: EstadoDeObligacion): TonoDeEstado {
    return TONO_DE_ESTADO[estado];
  }
  etiquetaDeEstado(estado: EstadoDeObligacion): string {
    return this.i18n.t(`calendar.status.${estado}`);
  }
  readonly movimientosDelDiaElegido = computed(() => this.store.dayMoves(this.store.selectedCalendarDate()));
  private readonly categoriasPorNombre = computed(
    () => new Map(this.store.categories().map((categoria) => [categoria.name, categoria])),
  );
  iconoDe(categoria: string): string {
    return this.categoriasPorNombre().get(categoria)?.icon ?? 'tag';
  }
  colorDe(categoria: string): string | null {
    return this.categoriasPorNombre().get(categoria)?.color ?? null;
  }
  tarjetasDelDia(iso: string): readonly FechaDeTarjeta[] {
    return this.fechasDeTarjetas().get(iso) ?? [];
  }
  etiquetaDeTarjeta(fecha: FechaDeTarjeta): string {
    return this.i18n.t(fecha.tipo === 'corte' ? 'calendar.card.cut' : 'calendar.card.due', { name: fecha.nombre });
  }
  etiquetaCortaDeTarjeta(fecha: FechaDeTarjeta): string {
    return this.i18n.t(fecha.tipo === 'corte' ? 'calendar.card.shortCut' : 'calendar.card.shortDue', {
      name: fecha.nombre,
    });
  }
  readonly fechasDeTarjetasDelPeriodo = computed(() =>
    this.calendarDays()
      .filter((dia) => dia.current)
      .flatMap(({ iso }) =>
        this.tarjetasDelDia(iso).map((fecha) => ({ iso, etiqueta: this.etiquetaDeTarjeta(fecha) })),
      ),
  );
  private readonly saldosPorDia = computed(() => {
    const base = this.store.baseCurrency();
    const plantillas = new Map(this.recurrences().map((recurrente) => [recurrente.id, recurrente.movementTemplate]));
    const previstos = this.projectedOccurrences()
      .filter((item) => item.amount.currency === base)
      .map((item) => ({
        fecha: item.occurrence,
        monto: efectoEnElDisponible(plantillas.get(item.recurrence.id) ?? null, Number(item.amount.amount)),
      }));
    const pagos = this.vencimientos()
      .filter((vencimiento) => vencimiento.account.currency === base)
      .map((vencimiento) => ({
        fecha: vencimiento.date,
        monto: -(this.cuotasPorTarjeta().get(vencimiento.account.id)?.[0] ?? this.store.deudaDe(vencimiento.account)),
      }));
    return saldosProyectados({
      hoy: this.store.hoy(),
      disponibleHoy: this.store.available(),
      eventos: [...previstos, ...pagos],
      dias: this.calendarDays().map((day) => day.iso),
    });
  });
  saldoProyectado(iso: string): number | null {
    return this.saldosPorDia().get(iso) ?? null;
  }
  readonly diasConFranjas = computed(() =>
    this.visibleCalendarDays().map((day) => {
      const movimientos = this.store.dayMoves(day.iso);
      return {
        ...day,
        ...franjasDelDia(movimientos),
        total: movimientos.length,
        titulo: new Intl.DateTimeFormat(this.locale(), { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(
          new Date(`${day.iso}T00:00:00Z`),
        ),
      };
    }),
  );
  readonly horasDeLaVista = computed(horasVisibles);
  readonly columnasDeHoras = computed(
    () =>
      `4.5rem repeat(${this.visibleCalendarDays().length}, minmax(${this.calendarView() === 'week' ? '7rem' : '0'}, 1fr))`,
  );
  etiquetaDeHora(hora: number): string {
    return new Intl.DateTimeFormat(this.locale(), { hour: 'numeric', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, 0, 1, hora)),
    );
  }
  abrirMovimiento(iso: string, id: string): void {
    this.store.selectedCalendarDate.set(iso);
    this.store.calendarReturnDate.set(iso);
    this.store.inspect('movement', id);
  }
  readonly calendarTitle = computed(() => {
    const date = new Date(`${this.store.selectedCalendarDate()}T00:00:00Z`);
    const view = this.calendarView();
    if (view === 'year') return String(this.calendarYear());
    if (view === 'day')
      return new Intl.DateTimeFormat(this.locale(), { dateStyle: 'long', timeZone: 'UTC' }).format(date);
    if (view === 'week') return tituloDeRango(this.periodoVisible(), this.locale());
    return `${this.calendarMonths()[this.calendarMonth()].label} ${this.calendarYear()}`;
  });

  async loadCalendarProjection(): Promise<void> {
    const pedido = ++this.solicitudDeProyeccion;
    const organizacion = this.store.organization()?.id;
    const usuario = this.store.user()?.id;
    const vigente = () =>
      pedido === this.solicitudDeProyeccion &&
      this.store.organization()?.id === organizacion &&
      this.store.user()?.id === usuario;
    this.proyeccionCargando.set(true);
    try {
      await this.cargarProyeccion(vigente);
    } finally {
      if (vigente()) this.proyeccionCargando.set(false);
    }
  }

  private async cargarProyeccion(vigente: () => boolean): Promise<void> {
    const end = this.periodoSiguiente().hasta;
    const start = inicioDeLaProyeccion(this.store.hoy(), this.periodoVisible().desde, end);
    let fallaronProyecciones = false;
    let fallaronRecurrentes = false;

    if (this.can(P.calendario.ver)) {
      try {
        const proyeccion = await firstValueFrom(this.agenda.proyeccion(start, end));
        if (vigente()) this.projectedOccurrences.set(proyeccion);
      } catch {
        fallaronProyecciones = true;
      }
    }
    if (!vigente()) return;
    if (this.can(P.calendario.recurrencias.listar)) {
      try {
        const recurrentes = await firstValueFrom(this.agenda.recurrentes());
        if (vigente()) this.recurrences.set(recurrentes);
      } catch {
        fallaronRecurrentes = true;
      }
      try {
        if (!vigente()) return;
        const inactivos = await firstValueFrom(this.agenda.inactivos());
        if (vigente()) this.recurrentesDesactivados.set(inactivos);
      } catch {
        if (vigente()) this.recurrentesDesactivados.set([]);
      }
    }

    if (!vigente()) return;
    if (fallaronProyecciones && fallaronRecurrentes) this.store.toast.set(this.i18n.t('calendar.load.failedBoth'));
    else if (fallaronProyecciones) this.store.toast.set(this.i18n.t('calendar.load.failedProjections'));
    else if (fallaronRecurrentes) this.store.toast.set(this.i18n.t('calendar.load.failedRecurrences'));
  }
  compromisosDe(iso: string): readonly CompromisoPresentado[] {
    return this.presentador.presentarTodos(this.compromisos.delDia(iso).map((item) => this.conCuotaDelMes(item)));
  }
  readonly compromisosDelDiaElegido = computed(() => this.compromisosDe(this.fechaElegida()));
  private readonly cuotaElegidaId = signal<string | null>(null);
  readonly verPrestamoDeLaCuota = signal(false);
  readonly cuotaElegida = computed(
    () => this.compromisosDelDiaElegido().find((item) => item.id === this.cuotaElegidaId()) ?? null,
  );
  readonly abriendoPagoDeCuota = signal(false);
  async abrirPagoDeCuota(): Promise<void> {
    const cuota = this.cuotaElegida()?.compromiso;
    const id = cuota?.pagoQueCompleto?.movimientoId;
    if (!cuota || !id || this.abriendoPagoDeCuota()) return;
    const organizacion = this.store.organization()?.id;
    this.abriendoPagoDeCuota.set(true);
    try {
      if (!this.store.movimiento(id)) {
        const fila = await firstValueFrom(this.api.movement(id));
        if (this.store.organization()?.id !== organizacion || this.cuotaElegida()?.id !== cuota.id) return;
        this.store.recordarMovimientos([toMovement(this.i18n, this.store.kindCatalog(), fila)]);
      }
      this.cerrarCuotaElegida();
      this.abrirMovimiento(cuota.fecha, id);
    } catch {
      this.store.toast.set(this.i18n.t('calendar.loan.paymentUnavailable'));
    } finally {
      this.abriendoPagoDeCuota.set(false);
    }
  }
  readonly prestamoDeLaCuota = computed(() => {
    const cuota = this.cuotaElegida()?.compromiso;
    return this.compromisos.obligaciones.valor()?.find((prestamo) => prestamo.id === cuota?.origenId);
  });
  private readonly vencidasConMora = computed(() => {
    const deuda = this.prestamoDeLaCuota();
    return deuda ? moraDePrestamo(deuda, this.store.hoy()) : [];
  });
  readonly moraDeLaCuota = computed(() => {
    const cuota = this.cuotaElegida()?.compromiso;
    return cuota?.estado === 'vencido' ? this.vencidasConMora().find((fila) => fila.fecha === cuota.fecha) : undefined;
  });
  readonly moraEstimadaDelPrestamo = computed(() =>
    this.vencidasConMora().reduce((suma, cuota) => suma + cuota.mora, 0),
  );
  readonly proximoVencimientoConMora = computed(() => {
    const deuda = this.prestamoDeLaCuota();
    return deuda ? proximoVencimientoSinPagar(deuda, this.store.hoy(), this.vencidasConMora()) : null;
  });
  readonly puedeRegistrarPagoDeCuota = computed(() => {
    const deuda = this.prestamoDeLaCuota();
    return (
      !!deuda &&
      deuda.direction === OBLIGATION_DIRECTION.payable &&
      !obligacionSaldada(deuda) &&
      this.cuotaElegida()?.compromiso.estado !== 'pagado' &&
      !this.cuotaElegida()?.compromiso.pagoQueCompleto &&
      (this.can(P.movimientos.pagos.crear) || this.can(P.movimientos.crear))
    );
  });
  registrarPagoDeCuota(): void {
    const cuota = this.cuotaElegida()?.compromiso;
    if (!cuota || !this.puedeRegistrarPagoDeCuota()) return;
    const sugerido = this.moraDeLaCuota()?.pagoEstimado ?? cuota.monto ?? undefined;
    this.cerrarCuotaElegida();
    this.store.form.set({
      kind: 'debt-payment',
      targetId: cuota.origenId,
      importeSugerido: sugerido,
      vencimientoSugerido: cuota.fecha,
    });
  }
  cerrarCuotaElegida(): void {
    this.cuotaElegidaId.set(null);
    this.verPrestamoDeLaCuota.set(false);
  }
  movimientoRegistradoDe(compromiso: Compromiso): Movement | undefined {
    if (compromiso.tipo !== 'recurrente' || compromiso.estado !== 'pagado') return undefined;
    const candidatos = this.movimientosDe(compromiso.fecha).filter(
      (movimiento) =>
        movimiento.recurrenceId === compromiso.origenId && movimiento.status === 'confirmed' && !movimiento.anulado,
    );
    return candidatos.length === 1 ? candidatos[0] : undefined;
  }
  readonly porConfirmar = signal<ApiProjectedOccurrence | null>(null);
  private ocurrenciaPorConfirmar(compromiso: Compromiso): ApiProjectedOccurrence | undefined {
    if (!this.can(P.calendario.proyecciones.crear) || !esOcurrenciaConfirmable(compromiso.fecha)) return undefined;
    return this.compromisos.ocurrenciaPendiente(compromiso);
  }
  inspeccionarCompromiso(compromiso: Compromiso): void {
    if (compromiso.tipo === 'cuota-obligacion') {
      this.selectCalendarDay(compromiso.fecha);
      this.verPrestamoDeLaCuota.set(false);
      this.cuotaElegidaId.set(compromiso.id);
      return;
    }
    const movimiento = this.movimientoRegistradoDe(compromiso);
    const ocurrencia = this.ocurrenciaPorConfirmar(compromiso);
    if (movimiento) this.abrirMovimiento(compromiso.fecha, movimiento.id);
    else if (ocurrencia) this.porConfirmar.set(ocurrencia);
    else if (compromiso.tipo === 'recurrente') this.irAFecha(compromiso.fecha);
    else if (
      this.pantalla.dispositivo() === 'tableta' &&
      compromiso.cuentaId &&
      (compromiso.tipo === 'pago-tarjeta' || compromiso.tipo === 'corte-tarjeta')
    ) {
      this.inspeccionar('account', compromiso.cuentaId);
    } else this.presentador.inspeccionar(compromiso);
  }
  proximaFechaDe(recurrenteId: string): string | null {
    const siguiente = this.compromisos
      .todos()
      .find((c) => c.tipo === 'recurrente' && c.origenId === recurrenteId && c.estado !== 'pagado');
    return siguiente?.fecha ?? null;
  }
  private cuotasEn(rango: RangoDeFechas): EntradaDeAgenda[] {
    const pendientes = new Map<string, Compromiso>();
    for (const cuota of this.compromisos.entre(rango.desde, rango.hasta)) {
      if (cuota.tipo === 'cuota-obligacion' && cuota.estado !== 'pagado' && !cuota.pagoQueCompleto)
        pendientes.set(cuota.id, cuota);
    }
    return [...pendientes.values()].map((c) => ({
      tipo: 'cuota' as const,
      fecha: c.fecha,
      cuota: this.presentador.presentar(c),
    }));
  }
  readonly vencimientos = computed(() =>
    cardDues(creditCards(this.store.data().accounts), (tarjeta) => this.store.deudaDe(tarjeta), this.store.hoy()),
  );
  private readonly anclaDelPeriodo = computed(() => {
    const vista = this.calendarView();
    if (vista === 'day' || vista === 'week') return this.store.selectedCalendarDate();
    const mes = vista === 'year' ? 1 : this.calendarMonth() + 1;
    return `${this.calendarYear()}-${String(mes).padStart(2, '0')}-01`;
  });
  readonly LIMITE_DE_AGENDA = 8;
  readonly periodoVisible = computed(() => rangoVisible(this.calendarView(), this.anclaDelPeriodo()));
  readonly periodoSiguiente = computed(() => rangoSiguiente(this.calendarView(), this.anclaDelPeriodo()));
  private ocurrenciasEn(rango: RangoDeFechas): readonly ApiProjectedOccurrence[] {
    const registradas = new Set(
      this.recurrences().flatMap((rec) => rec.materializedOccurrences.map((fecha) => rec.id + ':' + fecha)),
    );
    return this.projectedOccurrences()
      .filter((item) => enRango(item.occurrence, rango) && !registradas.has(item.recurrence.id + ':' + item.occurrence))
      .sort((a, b) => a.occurrence.localeCompare(b.occurrence));
  }
  readonly ocurrenciasPendientes = computed(() => this.ocurrenciasEn(this.periodoVisible()));
  readonly ocurrenciasProximas = computed(() => this.ocurrenciasEn(this.periodoSiguiente()));
  readonly recurrentesDelPeriodo = computed(() => {
    const visible = this.periodoVisible();
    const conPendiente = new Set(this.ocurrenciasPendientes().map((item) => item.recurrence.id));
    return this.recurrences().filter(
      (recurrente) =>
        conPendiente.has(recurrente.id) || recurrente.materializedOccurrences.some((fecha) => enRango(fecha, visible)),
    );
  });
  readonly vencimientosPendientes = computed(() =>
    this.vencimientos().filter((vencimiento) => enRango(vencimiento.date, this.periodoVisible())),
  );
  readonly vencimientosProximos = computed(() =>
    this.vencimientos().filter((vencimiento) => enRango(vencimiento.date, this.periodoSiguiente())),
  );
  readonly movimientosPendientes = computed(() =>
    this.proximosMovimientos().filter((movimiento) => enRango(movimiento.date, this.periodoVisible())),
  );
  readonly movimientosProximos = computed(() =>
    this.proximosMovimientos().filter((movimiento) => enRango(movimiento.date, this.periodoSiguiente())),
  );
  readonly cuotasPendientes = computed(() => this.cuotasEn(this.periodoVisible()));
  readonly cuotasProximas = computed(() => this.cuotasEn(this.periodoSiguiente()));
  readonly hayPendientes = computed(
    () =>
      this.ocurrenciasPendientes().length +
        this.vencimientosPendientes().length +
        this.cuotasPendientes().length +
        this.movimientosPendientes().length >
      0,
  );
  readonly hayProximos = computed(
    () =>
      this.ocurrenciasProximas().length +
        this.vencimientosProximos().length +
        this.cuotasProximas().length +
        this.movimientosProximos().length >
      0,
  );
  readonly proximosMovimientos = computed(() => {
    const hoy = this.store.hoy();
    const fuente = this.calendarView() === 'year' ? this.resumenAnual.proximos() : this.delRango.movimientos();
    return fuente
      .filter((movimiento) => movimiento.date > hoy)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 7);
  });
  readonly agendaPendiente = computed<readonly EntradaDeAgenda[]>(() => [
    ...this.cuotasPendientes(),
    ...this.ocurrenciasPendientes().map((item) => ({ tipo: 'recurrente' as const, fecha: item.occurrence, item })),
    ...this.vencimientosPendientes().map((vencimiento) => ({
      tipo: 'vencimiento' as const,
      fecha: vencimiento.date,
      vencimiento,
    })),
    ...this.movimientosPendientes().map((movimiento) => ({
      tipo: 'movimiento' as const,
      fecha: movimiento.date,
      movimiento,
    })),
  ]);
  readonly agendaProxima = computed<readonly EntradaDeAgenda[]>(() =>
    ordenarAgenda<EntradaDeAgenda>([
      ...this.cuotasProximas(),
      ...this.ocurrenciasProximas().map((item) => ({ tipo: 'recurrente' as const, fecha: item.occurrence, item })),
      ...this.vencimientosProximos().map((vencimiento) => ({
        tipo: 'vencimiento' as const,
        fecha: vencimiento.date,
        vencimiento,
      })),
      ...this.movimientosProximos().map((movimiento) => ({
        tipo: 'movimiento' as const,
        fecha: movimiento.date,
        movimiento,
      })),
    ]),
  );
  claveDeAgenda(entrada: EntradaDeAgenda): string {
    const id =
      entrada.tipo === 'recurrente'
        ? entrada.item.recurrence.id
        : entrada.tipo === 'vencimiento'
          ? entrada.vencimiento.account.id
          : entrada.tipo === 'cuota'
            ? entrada.cuota.id
            : entrada.movimiento.id;
    return `${entrada.tipo}:${entrada.fecha}:${id}`;
  }
  readonly sinCompromisos = computed(() => !this.hayPendientes() && !this.hayProximos());
  readonly hayAgenda = computed(
    () => this.recurrences().length > 0 || this.recurrentesDesactivados().length > 0 || !this.sinCompromisos(),
  );
  readonly cargandoAgenda = computed(() => this.proyeccionCargando() || this.cargandoRango());
  fechaCorta(iso: string): string {
    return new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
      new Date(`${iso}T00:00:00Z`),
    );
  }
  readonly porEliminar = signal<ApiRecurrence | null>(null);
  frecuencia(recurrente: ApiRecurrence): string {
    return this.i18n.t(`calendar.recurring.frequency.${recurrente.schedule.frequency}`, {
      n: recurrente.schedule.interval,
    });
  }
  async eliminarRecurrente(): Promise<void> {
    const recurrente = this.porEliminar();
    this.porEliminar.set(null);
    if (!recurrente) return;
    try {
      await firstValueFrom(this.api.deleteRecurrence(recurrente.id));
      this.store.toast.set(this.i18n.t('calendar.recurring.deactivated', { name: recurrente.name }));
      await this.loadCalendarProjection();
    } catch {
      this.store.toast.set(this.i18n.t('calendar.recurring.deactivateFailed'));
    }
  }
  async editarRecurrente(
    recurrente: ApiRecurrence,
    name: string,
    amount: string,
    schedule = recurrente.schedule,
  ): Promise<boolean> {
    try {
      await firstValueFrom(
        this.api.updateRecurrence(recurrente.id, {
          name,
          amount: { amount, currency: recurrente.amount.currency },
          schedule,
          isActive: recurrente.isActive,
        }),
      );
      await this.loadCalendarProjection();
      this.store.toast.set(this.i18n.t('calendar.recurring.updated'));
      return true;
    } catch (error) {
      this.store.toast.set(error instanceof Error ? error.message : this.i18n.t('calendar.recurring.updateFailed'));
      return false;
    }
  }
  async reactivarRecurrente(recurrente: ApiRecurrence): Promise<void> {
    try {
      await firstValueFrom(this.api.reactivateRecurrence(recurrente.id));
      this.store.toast.set(this.i18n.t('calendar.recurring.reactivated', { name: recurrente.name }));
      await this.loadCalendarProjection();
    } catch {
      this.store.toast.set(this.i18n.t('calendar.recurring.reactivateFailed'));
    }
  }
  async materialize(item: ApiProjectedOccurrence, occurredOn?: string): Promise<boolean> {
    if (!this.can(P.calendario.proyecciones.crear) || !esOcurrenciaConfirmable(item.occurrence)) return false;
    if (occurredOn !== undefined && !esFechaOcurridaValida(occurredOn)) {
      this.store.toast.set(this.i18n.t('calendar.agenda.occurredDateInvalid'));
      return false;
    }
    try {
      await firstValueFrom(
        this.api.materializeRecurrence(item.recurrence.id, {
          occurrence: item.occurrence,
          idempotencyKey: crypto.randomUUID(),
          ...(occurredOn !== undefined ? { occurredOn } : {}),
        }),
      );
      this.store.toast.set(this.i18n.t('calendar.agenda.materialized'));
      this.compromisos.recargar();
      await this.loadCalendarProjection();
      void this.movementsBook.loadMovementPage(1);
      return true;
    } catch (error) {
      this.store.toast.set(error instanceof Error ? error.message : this.i18n.t('calendar.agenda.materializeFailed'));
      return false;
    }
  }
  setCalendarView(view: 'day' | 'week' | 'month' | 'year'): void {
    this.calendarView.set(view);
    this.hojaDeVista.set(false);
    void this.loadCalendarProjection();
  }
  elegirVista(valor: string): void {
    this.setCalendarView(valor as 'day' | 'week' | 'month' | 'year');
  }
  verElDiaElegido(): void {
    this.setCalendarView('day');
  }
  shiftCalendar(direction: -1 | 1): void {
    const selected = new Date(`${this.store.selectedCalendarDate()}T00:00:00Z`);
    const view = this.calendarView();
    if (view === 'day') selected.setUTCDate(selected.getUTCDate() + direction);
    else if (view === 'week') selected.setUTCDate(selected.getUTCDate() + direction * 7);
    else {
      const meses = selected.getUTCFullYear() * 12 + selected.getUTCMonth() + direction * (view === 'month' ? 1 : 12);
      const anio = Math.floor(meses / 12);
      const mes = meses % 12;
      const diasDelMes = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
      selected.setTime(Date.UTC(anio, mes, Math.min(selected.getUTCDate(), diasDelMes)));
    }
    this.calendarYear.set(selected.getUTCFullYear());
    this.calendarMonth.set(selected.getUTCMonth());
    this.store.selectedCalendarDate.set(selected.toISOString().slice(0, 10));
    void this.loadCalendarProjection();
  }
  goCalendarToday(): void {
    const hoy = fechaDeHoy(this.store.hoy());
    this.calendarYear.set(hoy.anio);
    this.calendarMonth.set(hoy.mes);
    this.store.selectedCalendarDate.set(hoy.iso);
    void this.loadCalendarProjection();
  }
  irAFecha(iso: string): void {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    const [anio, mes] = iso.split('-').map(Number);
    this.calendarYear.set(anio);
    this.calendarMonth.set(mes - 1);
    this.store.selectedCalendarDate.set(iso);
    void this.loadCalendarProjection();
  }
  openCalendarMonth(month: number): void {
    this.calendarMonth.set(month);
    this.store.selectedCalendarDate.set(`${this.calendarYear()}-${String(month + 1).padStart(2, '0')}-01`);
    this.calendarView.set('month');
    void this.loadCalendarProjection();
  }
  conteoDelMes(month: number): number | null {
    return this.resumenAnual.conteosPorMes()?.[month] ?? null;
  }
  reintentarAnio(): void {
    this.resumenAnual.reintentar();
  }
  elegirDia(iso: string): void {
    this.store.calendarReturnDate.set(null);
    if (iso.slice(0, 7) === this.store.selectedCalendarDate().slice(0, 7) && this.calendarView() !== 'day') {
      this.store.selectedCalendarDate.set(iso);
      return;
    }
    this.irAFecha(iso);
  }
  selectCalendarDay(iso: string): void {
    this.elegirDia(iso);
  }
}
