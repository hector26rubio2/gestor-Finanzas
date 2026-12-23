import { ApiObligation, OBLIGATION_DIRECTION } from '@core/api/obligations.api';
import { P } from '@core/modelo/permissions';
import type { ApiCategory } from '@core/api/categories.api';
import type { Account } from '@core/state';
import type { Fila } from '../borrador';

export interface FuentesDeRegistros {
  readonly personas: readonly { id: string; name: string }[];
  readonly categorias: () => readonly ApiCategory[];
  readonly cuentas: readonly Account[];
  readonly deudas: () => readonly ApiObligation[];
  readonly permite: (permiso: string) => boolean;
}

const vinculo = (registro: { id: string; name: string }) => ({ ref: 'vinculo:' + registro.id, name: registro.name });

export function registrosExistentes(fuentes: FuentesDeRegistros): Partial<Record<string, Fila[]>> {
  const { permite, personas, cuentas } = fuentes;
  return {
    obligations:
      permite(P.personas.obligaciones.listar) && permite(P.personas.ver)
        ? fuentes
            .deudas()
            .filter((d) => d.description && personas.some((p) => p.id === d.counterparty.id))
            .map((d) => ({
              ref: 'vinculo:' + d.id,
              name: d.description,
              currency: d.currency,
              openedOn: d.openedOn,
              direction: d.direction === OBLIGATION_DIRECTION.payable ? 'Payable' : 'Receivable',
              counterpartyRef: 'vinculo:' + d.counterparty.id,
              principal: '0',
            }))
        : [],
    people: permite(P.personas.ver) ? personas.map(vinculo) : [],
    categories: permite(P.cuentas.categorias.listar)
      ? fuentes
          .categorias()
          .filter((c) => c.isActive)
          .map((c) => ({ ...vinculo(c), type: c.type === 1 ? 'Income' : 'Expense' }))
      : [],
    accounts: permite(P.cuentas.ver)
      ? cuentas
          .filter((a) => a.type !== 'credit')
          .map((a) => ({ ...vinculo(a), currency: a.currency, kind: a.type[0].toUpperCase() + a.type.slice(1) }))
      : [],
    cards: permite(P.cuentas.tarjetas.listar)
      ? cuentas
          .filter((a) => a.type === 'credit' && a.limit && a.cutDay && a.dueDay)
          .map((a) => ({
            ...vinculo(a),
            currency: a.currency,
            creditLimit: a.limit,
            statementDay: a.cutDay,
            paymentDueDay: a.dueDay,
            purchaseApr: a.annualRate ?? 0,
          }))
      : [],
  };
}

export function referenciasDeDestino(destino: string, doc: Fila, existentes: Partial<Record<string, Fila[]>>): Fila[] {
  const [tipo, sub] = destino.split('.');
  const filas = (doc[tipo] ?? []) as Fila[];
  if (sub)
    return filas
      .flatMap((r) => (Array.isArray(r[sub]) ? (r[sub] as Fila[]) : []))
      .filter((r) => !!r && typeof r === 'object');
  return [...filas, ...(existentes[tipo] ?? []).filter((r) => !filas.some((f) => f['ref'] === r['ref']))];
}

export function opcionesDeReferencias(referencias: readonly Fila[], nombreDelDestino: string) {
  const repeticiones = new Map<string, number>();
  return referencias
    .filter((r) => typeof r['ref'] === 'string' && r['isActive'] !== false)
    .map((r) => {
      const ref = String(r['ref']);
      const titulo = r['name'] || r['description'] || (ref.startsWith('vinculo:') ? nombreDelDestino : ref);
      const texto = [titulo, r['alias'], r['currency'], r['lastFour'], r['openedOn']].filter(Boolean).join(' · ');
      const n = (repeticiones.get(texto) ?? 0) + 1;
      repeticiones.set(texto, n);
      return { ref, label: n === 1 ? texto : texto + ' (' + n + ')' };
    });
}
