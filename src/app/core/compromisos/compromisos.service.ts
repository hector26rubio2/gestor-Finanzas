import { DestroyRef, Injectable, Injector, computed, inject } from '@angular/core';
import { ObligationsApi } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { saldosDePrestamos } from '@core/saldos';
import { AppStore, crearRecursoRemoto } from '@core/state';
import { addDaysToIso } from '@core/utils/dates';
import { AgendaRemota } from './agenda-remota';
import {
  type Compromiso,
  compromisosDelDia,
  derivarCompromisos,
  proximos,
  type TarjetaDeCompromisos,
} from './derivar-compromisos';

const DIAS_ATRAS = 45;
const DIAS_ADELANTE = 400;

@Injectable({ providedIn: 'root' })
export class CompromisosService {
  private readonly store = inject(AppStore);
  private readonly inyector = inject(Injector);
  private readonly i18n = inject(I18nService);
  private readonly agenda = inject(AgendaRemota);

  private readonly desde = addDaysToIso(this.store.hoy(), -DIAS_ATRAS);
  private readonly hasta = addDaysToIso(this.store.hoy(), DIAS_ADELANTE);

  private readonly proyeccion = crearRecursoRemoto({
    permiso: P.calendario.ver,
    cargar: () => this.agenda.proyeccion(this.desde, this.hasta),
  });
  private readonly recurrentes = crearRecursoRemoto({
    permiso: P.calendario.recurrencias.listar,
    cargar: () => this.agenda.recurrentes(),
  });
  readonly obligaciones = crearRecursoRemoto({
    permiso: P.personas.obligaciones.listar,
    cargar: () => this.inyector.get(ObligationsApi).obligations(),
  });

  readonly prestamos = computed(() =>
    ['cargando', 'error'].includes(this.obligaciones.estado())
      ? null
      : saldosDePrestamos(this.obligaciones.valor() ?? [], this.store.baseCurrency()),
  );

  private readonly tarjetas = computed<TarjetaDeCompromisos[]>(() =>
    this.store
      .data()
      .accounts.filter((cuenta) => cuenta.type === 'credit')
      .map((cuenta) => ({
        id: cuenta.id,
        name: cuenta.name,
        currency: cuenta.currency,
        cutDay: cuenta.cutDay,
        dueDay: cuenta.dueDay,
      })),
  );

  readonly todos = computed(() =>
    derivarCompromisos({
      desde: this.desde,
      hasta: this.hasta,
      hoy: this.store.hoy(),
      tarjetas: this.tarjetas(),
      deudaDeTarjeta: (id) => {
        const cuenta = this.store.data().accounts.find((c) => c.id === id);
        return cuenta ? this.store.deudaDe(cuenta) : 0;
      },
      ocurrencias: this.proyeccion.valor() ?? [],
      recurrentes: this.recurrentes.valor() ?? [],
      obligaciones: this.obligaciones.valor() ?? [],
    }),
  );

  readonly consultando = computed(() =>
    [this.proyeccion, this.recurrentes, this.obligaciones].some((recurso) => recurso.estado() === 'cargando'),
  );
  readonly cargando = computed(() =>
    [this.proyeccion, this.recurrentes, this.obligaciones].some((recurso) =>
      ['inactivo', 'cargando'].includes(recurso.estado()),
    ),
  );
  readonly fallo = computed(() => this.proyeccion.estado() === 'error');

  solicitar(destruccion: DestroyRef = inject(DestroyRef)): void {
    this.proyeccion.solicitar(destruccion);
    this.recurrentes.solicitar(destruccion);
    this.obligaciones.solicitar(destruccion);
  }

  ocurrenciaPendiente(compromiso: Compromiso) {
    if (compromiso.tipo !== 'recurrente' || !['vencido', 'pendiente'].includes(compromiso.estado)) return undefined;
    if (!this.todos().some((actual) => actual.id === compromiso.id && actual.estado !== 'pagado')) return undefined;
    return this.proyeccion
      .valor()
      ?.find((item) => item.recurrence.id === compromiso.origenId && item.occurrence === compromiso.fecha);
  }

  recargar(): void {
    this.proyeccion.recargar();
    this.recurrentes.recargar();
    this.obligaciones.recargar();
  }

  entre(desde: string, hasta: string): Compromiso[] {
    return this.todos().filter((compromiso) => compromiso.fecha >= desde && compromiso.fecha <= hasta);
  }

  delDia(fecha: string): Compromiso[] {
    return compromisosDelDia(this.todos(), fecha);
  }

  proximos(dias: number): Compromiso[] {
    return proximos(this.todos(), this.store.hoy(), dias);
  }

  titulo(compromiso: Compromiso): string {
    const claves = {
      'corte-tarjeta': 'calendar.card.cut',
      'pago-tarjeta': 'calendar.card.due',
      'cuota-obligacion': 'compromisos.cuota',
      recurrente: 'compromisos.recurrente',
      'accion-de-plan': 'compromisos.plan',
    } as const;
    const titulo = this.i18n.t(claves[compromiso.tipo], { name: compromiso.titulo });
    return compromiso.tipo === 'cuota-obligacion' && compromiso.numeroDeCuota && compromiso.totalDeCuotas
      ? titulo +
          ' · ' +
          this.i18n.t('people.debts.installmentOf', {
            current: compromiso.numeroDeCuota,
            total: compromiso.totalDeCuotas,
          })
      : titulo;
  }

  estado(compromiso: Compromiso): string {
    const cerrado = compromiso.tipo === 'corte-tarjeta' && compromiso.estado === 'pagado';
    if (compromiso.pagoQueCompleto && compromiso.pagoQueCompleto.fecha > compromiso.fecha)
      return this.i18n.t('calendar.loan.paidLate');
    return this.i18n.t(`compromisos.estado.${cerrado ? 'cerrado' : compromiso.estado}`);
  }
}
