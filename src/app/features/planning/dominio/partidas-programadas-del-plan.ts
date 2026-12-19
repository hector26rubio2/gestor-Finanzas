import type { ApiObligation, ApiProjectedOccurrence, ApiRecurrence } from '@core/api';
import { OBLIGATION_DIRECTION } from '@core/api';
import type { Compromiso } from '@core/compromisos';
import type { Account } from '@core/state';
import { MovementKind } from '@core/utils/movement-kinds';
import { mesDeCumplimiento, type PartidaDeLiquidez } from './liquidez-del-plan';

interface EntradaDePartidasProgramadas {
  hoy: string;
  moneda: string;
  meses: readonly string[];
  obligaciones: readonly Pick<
    ApiObligation,
    'id' | 'status' | 'direction' | 'totalOutstanding' | 'interestOutstanding'
  >[];
  compromisos: readonly Compromiso[];
  recurrentes: readonly Pick<
    ApiRecurrence,
    | 'id'
    | 'name'
    | 'kind'
    | 'isActive'
    | 'materializedOccurrences'
    | 'movementTemplate'
    | 'sourceAccount'
    | 'destinationAccount'
    | 'target'
  >[];
  cuentas: readonly Pick<Account, 'id' | 'type' | 'currency'>[];
  categorias: readonly { id: string; name: string }[];
  ocurrencias: readonly ApiProjectedOccurrence[];
}

export function partidasProgramadasDelPlan(entrada: EntradaDePartidasProgramadas) {
  const { hoy, moneda } = entrada;
  const partidas = new Map<string, PartidaDeLiquidez[]>();
  const agregar = (mes: string, partida: PartidaDeLiquidez) => {
    if (!entrada.meses.includes(mes) || !Number.isFinite(partida.monto) || partida.monto === 0) return;
    partidas.set(mes, [...(partidas.get(mes) ?? []), partida]);
  };
  const obligaciones = new Map(entrada.obligaciones.map((o) => [o.id, o]));
  const pendientes = new Map(
    [...obligaciones].map(([id, o]) => [
      id,
      Math.max(0, Number(o.totalOutstanding.amount) + Number(o.interestOutstanding?.amount ?? 0)),
    ]),
  );
  for (const c of entrada.compromisos) {
    if (c.tipo !== 'cuota-obligacion' || c.estado === 'pagado' || c.moneda !== moneda || c.monto == null) continue;
    const o = obligaciones.get(c.origenId);
    if (!o || o.status !== 1) continue;
    const cobro = o.direction === OBLIGATION_DIRECTION.receivable;
    if (cobro && c.fecha < hoy) continue;
    const saldo = pendientes.get(o.id) ?? 0;
    const monto = Math.max(0, Math.min(c.monto, saldo));
    pendientes.set(o.id, saldo - monto);
    agregar(mesDeCumplimiento(c.fecha, hoy), {
      id: c.id,
      nombre: c.titulo,
      monto: cobro ? monto : -monto,
      origen: cobro ? 'cobro' : 'credito',
      fecha: c.fecha < hoy ? hoy : c.fecha,
      fechaOrigen: c.fecha,
    });
  }
  const recurrentes = new Map(entrada.recurrentes.map((r) => [r.id, r]));
  const cuentas = new Map(entrada.cuentas.map((c) => [c.id, c]));
  const categorias = new Map(entrada.categorias.map((c) => [c.id, c.name]));
  const ids = new Set<string>();
  for (const p of entrada.ocurrencias) {
    const r = recurrentes.get(p.recurrence.id);
    if (
      !r ||
      r.isActive === false ||
      p.amount.currency !== moneda ||
      p.occurrence < hoy ||
      r.kind !== 1 ||
      r.materializedOccurrences.includes(p.occurrence)
    )
      continue;
    const id = r.id + ':' + p.occurrence;
    if (ids.has(id)) continue;
    const esIngreso = r.movementTemplate === MovementKind.income;
    if (!esIngreso && r.movementTemplate !== MovementKind.expense) continue;
    const cuenta = cuentas.get(
      (esIngreso ? (r.destinationAccount ?? r.sourceAccount) : (r.sourceAccount ?? r.destinationAccount)) ??
        r.target['account'] ??
        '',
    );
    if (!cuenta || cuenta.type === 'credit' || cuenta.currency !== moneda) continue;
    ids.add(id);
    const categoria = categorias.get(r.target['category'] ?? '') ?? r.target['categoryName'] ?? undefined;
    agregar(p.occurrence.slice(0, 7), {
      id,
      monto: Number(p.amount.amount) * (esIngreso ? 1 : -1),
      nombre: r.name,
      origen: 'recurrente',
      fecha: p.occurrence,
      categoria,
    });
  }
  return partidas;
}
