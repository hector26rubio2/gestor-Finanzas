import type { ApiProjectedOccurrence } from '@core/api';
import { P } from '@core/session';
import type { Account, Person } from '@core/state';
import { type CardDue, cardDues } from '@features/accounts/card-insights';
import { ordenarAgenda } from '@features/calendar/agenda';

export const DIAS_DE_AGENDA = 14;

export interface VisualesDelResumen {
  readonly indicadores: boolean;
  readonly flujo: boolean;
  readonly categorias: boolean;
  readonly tarjetas: boolean;
  readonly presupuestos: boolean;
  readonly deudores: boolean;
  readonly agenda: boolean;
}

export function visualesDelResumen(permite: (permiso: string) => boolean): VisualesDelResumen {
  return {
    indicadores: [P.dashboard.kpi.ingresos, P.dashboard.kpi.gastos, P.dashboard.kpi.balance].some(permite),
    flujo: permite(P.dashboard.widget.flujo),
    categorias: permite(P.dashboard.widget.categorias),
    tarjetas: permite(P.dashboard.widget.compromisos),
    presupuestos: permite(P.cuentas.categorias.listar),
    deudores: permite(P.personas.deudas.listar),
    agenda: permite(P.calendario.ver),
  };
}

export interface TarjetaPorPagar {
  readonly cuenta: Account;
  readonly deuda: number;
  readonly fecha: string | null;
  readonly dias: number | null;
}

export function tarjetasPorPagar(
  cuentas: readonly Account[],
  deudaDe: (cuenta: Account) => number,
  hoy: string,
): TarjetaPorPagar[] {
  const conDeuda = cuentas.filter((cuenta) => cuenta.type === 'credit' && deudaDe(cuenta) > 0);
  const conFecha = cardDues(conDeuda, deudaDe, hoy).map((pago) => ({
    cuenta: pago.account,
    deuda: deudaDe(pago.account),
    fecha: pago.date,
    dias: pago.days,
  }));
  const sinFecha = conDeuda
    .filter((cuenta) => !cuenta.dueDay)
    .map((cuenta) => ({ cuenta, deuda: deudaDe(cuenta), fecha: null, dias: null }));
  return [...conFecha, ...sinFecha];
}

export function quienMeDebe(personas: readonly Person[]): Person[] {
  return personas
    .filter((persona) => persona.owed > 0 || (persona.otherCurrencies?.some((otra) => otra.owed > 0) ?? false))
    .sort((a, b) => b.owed - a.owed);
}

export type EntradaDeAgenda =
  | { readonly tipo: 'recurrente'; readonly fecha: string; readonly ocurrencia: ApiProjectedOccurrence }
  | { readonly tipo: 'vencimiento'; readonly fecha: string; readonly pago: CardDue };

export function agendaProxima(fuentes: {
  ocurrencias: readonly ApiProjectedOccurrence[];
  vencimientos: readonly CardDue[];
  hoy: string;
  hasta: string;
}): EntradaDeAgenda[] {
  const entradas: EntradaDeAgenda[] = [
    ...fuentes.ocurrencias.map((ocurrencia) => ({
      tipo: 'recurrente' as const,
      fecha: ocurrencia.occurrence,
      ocurrencia,
    })),
    ...fuentes.vencimientos.map((pago) => ({ tipo: 'vencimiento' as const, fecha: pago.date, pago })),
  ];
  return ordenarAgenda(entradas.filter((entrada) => entrada.fecha >= fuentes.hoy && entrada.fecha <= fuentes.hasta));
}

export function fechaCorta(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

export function sumarDias(iso: string, dias: number): string {
  const fecha = new Date(`${iso}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}
