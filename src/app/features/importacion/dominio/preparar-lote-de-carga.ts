import { Campo, Fila, Lote, unir } from '../borrador';

export interface ContextoDeCarga {
  tipos: string[];
  esquema: Record<string, Campo>;
  existentes: () => Partial<Record<string, Fila[]>>;
}

export function prepararLoteDeCarga(lotes: Lote[], contexto: ContextoDeCarga): Fila {
  const doc = lotes.length ? unir(lotes, contexto.tipos) : {};
  if (lotes.some((l) => l.modo === 'manual')) {
    vincular(doc, contexto.esquema, contexto.existentes);
    prepararPagos(doc);
  }
  return doc;
}

function vincular(doc: Fila, esquema: Record<string, Campo>, existentes: ContextoDeCarga['existentes']): void {
  const incluir = (destino: string, ref: unknown) => {
    if (typeof ref !== 'string' || !ref.startsWith('vinculo:')) return;
    const lista = (doc[destino] ?? []) as Fila[];
    if (lista.some((r) => r['ref'] === ref)) return;
    const registro = existentes()[destino]?.find((r) => r['ref'] === ref);
    if (!registro) throw Error('El registro seleccionado ya no está disponible.');
    doc[destino] = [...lista, { ...registro }];
    if (destino === 'obligations') incluir('people', registro['counterpartyRef']);
  };
  for (const [tipo, filas] of Object.entries(doc)) {
    if (!Array.isArray(filas)) continue;
    for (const [k, c] of Object.entries(esquema[tipo]?.items?.properties ?? {})) {
      const destino = c['x-ref'];
      for (const fila of filas) {
        if (destino) incluir(destino, fila[k]);
        if (k === 'shares' && Array.isArray(fila[k]))
          for (const parte of fila[k]) incluir('people', parte?.counterpartyRef);
      }
    }
  }
}

function prepararPagos(doc: Fila) {
  const movimientos = (doc['movements'] ?? []) as Fila[];
  const deudas = (doc['obligations'] ?? []) as Fila[];
  for (const [i, m] of movimientos.entries()) {
    if (m['capitalPagado'] == null && m['interesesPagados'] == null) continue;
    const deuda = deudas.find((d) => d['ref'] === m['obligationRef']);
    const capital = String(m['capitalPagado'] ?? '');
    const intereses = String(m['interesesPagados'] ?? '');
    if (!deuda || m['kind'] !== 'LoanRepayment' || ![capital, intereses].every((v) => /^\d+(?:\.\d+)?$/.test(v)))
      throw Error('Indica capital e intereses por separado. Si no hubo intereses escribe 0.');
    if (typeof m['ref'] !== 'string' || !m['ref'].trim()) throw Error('Indica la referencia única del abono.');
    const asiento = {
      ref: 'abono-' + m['ref'],
      type: 'Payment',
      date: m['date'],
      principalDelta: '-' + capital,
      interestDelta: '-' + intereses,
      movementRef: m['ref'],
    };
    const indice = deudas.indexOf(deuda);
    deudas[indice] = { ...deuda, entries: [...((deuda['entries'] ?? []) as Fila[]), asiento] };
    const pago = { ...m, counterpartyRef: deuda['counterpartyRef'] } as Fila;
    delete pago['capitalPagado'];
    delete pago['interesesPagados'];
    movimientos[i] = pago;
  }
}
