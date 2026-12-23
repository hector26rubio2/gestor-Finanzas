import { sumar } from './conciliacion';
import type { Fila, Plan } from './borrador';

type Registro = Plan['registros'][number];
type Grafo = Plan['grafo'];
type Origen = { fila: Fila; superior?: Fila; clase: string; ref: string };
export type Extremo = { ref: string; etiqueta: string; icono: string };
type RelacionDocumental = { etiqueta: string; extremo: Extremo };
const tiposDocumentales: Record<string, string> = {
  budgets: 'budget',
  recurrences: 'recurrence',
  'investments.valuations': 'valuation',
};
const iconos: Record<string, string> = {
  accounts: 'wallet',
  cards: 'accounts',
  people: 'people',
  categories: 'tag',
  obligations: 'bank',
  investments: 'portfolio',
  movements: 'movements',
  income: 'trendUp',
};
const clases: Record<string, string> = {
  Income: 'Ingreso',
  Expense: 'Gasto',
  OpeningBalance: 'Saldo inicial',
  TransferOut: 'Traslado · salida',
  TransferIn: 'Traslado · entrada',
  CardPurchase: 'Compra con tarjeta',
  CardBalanceTransfer: 'Compra de cartera',
  CardPayment: 'Pago de tarjeta',
  CardCashAdvance: 'Avance de tarjeta',
  CardInterest: 'Interés de tarjeta',
  CardFee: 'Cargo de tarjeta',
  LoanDisbursement: 'Desembolso',
  LoanRepayment: 'Pago de préstamo',
  Contribution: 'Aporte',
  Withdrawal: 'Retiro',
  Buy: 'Compra',
  Sell: 'Venta',
  Dividend: 'Dividendo',
  Fee: 'Comisión',
  Institution: 'Entidad',
  Person: 'Persona',
  Savings: 'Ahorros',
  Checking: 'Cuenta corriente',
  Cash: 'Efectivo',
  Wallet: 'Billetera',
  Disbursement: 'Desembolso',
  Payment: 'Abono',
  Charge: 'Cargo',
  Interest: 'Interés',
  Adjustment: 'Ajuste',
  Reversal: 'Reversión',
  Closure: 'Cierre',
};
const frecuencias: Record<string, [string, string]> = {
  Daily: ['Diaria', 'días'],
  Weekly: ['Semanal', 'semanas'],
  Monthly: ['Mensual', 'meses'],
  Yearly: ['Anual', 'años'],
};
const fuentes: Record<string, string> = {
  MarketPrice: 'Precio de mercado',
  Statement: 'Extracto',
  Manual: 'Manual',
};
export const textoDe = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
const lista = (v: unknown): Fila[] =>
  Array.isArray(v) ? v.filter((r): r is Fila => !!r && typeof r === 'object') : [];
const clave = (clase: string, ref: unknown) => (textoDe(ref) ? clase + ':' + textoDe(ref) : '');
const ingreso: Extremo = { ref: '', etiqueta: 'Ingresos', icono: 'trendUp' };
const gasto: Extremo = { ref: '', etiqueta: 'Gasto', icono: 'tag' };
const mismoImporte = (a: unknown, b: unknown) => {
  const valores = [textoDe(a), textoDe(b)];
  return valores.every((v) => /^-?\d+(?:\.\d+)?$/.test(v)) && sumar([valores[0]]) === sumar([valores[1]]);
};
const formato = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 4 });

type OperacionInversionVista = MovimientoVista & { origen?: Extremo; destino?: Extremo };
interface InversionVista {
  moneda: string;
  entidad: string;
  movimientos: OperacionInversionVista[];
  aportes: string;
  retiros: string;
  ultimoCorte?: { fecha: string; valor: string };
}
type MovimientoVista = Plan['detalles'][number]['movimientos'][number];
interface PrestamoVista {
  contraparte: string;
  cuenta: string;
  fecha: string;
  vence: string;
  direccion: string;
  moneda: string;
  principal: string;
  capitalPendiente: string | null;
  abonosCapital: string | null;
  movimientos: MovimientoVista[];
}
export function relacionarVistaPrevia(doc: Fila, plan: Plan | null) {
  const prestamos = new Map<string, PrestamoVista>();
  const inversiones = new Map<string, InversionVista>();
  const originales = new Map<string, Origen>();
  if (!plan)
    return { porRef: new Map<string, ReturnType<typeof describir>>(), grafo: undefined, prestamos, inversiones };
  const etiquetas = new Map<string, string>();
  const estados = new Map<string, Registro>();
  const operaciones = new Map<string, Fila[]>();
  for (const dato of plan.registros) {
    const id = clave(dato.coleccion, dato.ref);
    if (dato.estado === 'sinPermiso') continue;
    etiquetas.set(id, dato.etiqueta);
    estados.set(id, dato);
  }
  for (const n of plan.grafo.nodos) etiquetas.set(n.ref, n.etiqueta);
  for (const [clase, filas] of Object.entries(doc)) {
    for (const fila of lista(filas)) {
      const ref = clave(clase, fila.ref);
      if (!ref) continue;
      if (clase === 'movements' && fila.operationRef && estados.has(ref)) {
        const operacion = textoDe(fila.operationRef);
        operaciones.set(operacion, [...(operaciones.get(operacion) ?? []), fila]);
      }
      originales.set(ref, { fila, clase, ref });
      for (const sub of ['entries', 'operations', 'valuations'])
        for (const hijo of lista(fila[sub])) {
          const grupo = clase + '.' + sub;
          const id = clave(grupo, hijo.ref);
          if (id) originales.set(id, { fila: hijo, superior: fila, clase: grupo, ref: id });
        }
    }
  }
  const punto = (clase: string, ref: unknown): Extremo | undefined => {
    const id = clave(clase, ref);
    if (!id || !etiquetas.has(id)) return undefined;
    return { ref: id, etiqueta: etiquetas.get(id)!, icono: iconos[clase] ?? 'movements' };
  };
  const cuenta = (f: Fila) => punto('accounts', f.accountRef);
  const tarjeta = (f: Fila) => punto('cards', f.cardRef);
  const persona = (f: Fila) => punto('people', f.counterpartyRef);
  const categoria = (f: Fila) => punto('categories', f.categoryRef);
  function describir(r: Registro) {
    const p = originales.get(r.ref);
    const f = r.estado === 'sinPermiso' ? undefined : p?.fila;
    const padre = p?.superior;
    let origen: Extremo | undefined,
      destino: Extremo | undefined,
      vinculo = '';
    const relaciones: RelacionDocumental[] = [];
    const datos: { etiqueta: string; valor: string }[] = [];
    const dato = (etiqueta: string, valor: unknown) => {
      const texto = textoDe(valor);
      if (texto) datos.push({ etiqueta, valor: texto });
    };
    const relacion = (etiqueta: string, extremo?: Extremo) => {
      if (extremo) relaciones.push({ etiqueta, extremo });
    };
    const tipo = textoDe(f?.kind ?? f?.type ?? f?.instrumentType);
    let monto = f?.amount ?? f?.value ?? f?.principal ?? f?.creditLimit ?? f?.principalDelta;
    if (f && r.coleccion === 'movements') {
      const medio = cuenta(f) ?? tarjeta(f);
      const contra = persona(f);
      const grupo = operaciones.get(textoDe(f.operationRef)) ?? [];
      const par =
        grupo.length === 2
          ? grupo.find((x) => x !== f && x.currency === f.currency && mismoImporte(x.amount, f.amount))
          : undefined;
      const cargoCartera = grupo.length === 2 ? grupo.find((x) => x.kind === 'CardBalanceTransfer') : undefined;
      const origenCartera = cargoCartera ? grupo.find((x) => x !== cargoCartera) : undefined;
      const parejaCartera =
        cargoCartera &&
        origenCartera &&
        cargoCartera.effect === 'Neutral' &&
        cargoCartera.flow === 'Outflow' &&
        origenCartera.effect === 'Neutral' &&
        cargoCartera.date === origenCartera.date &&
        ((origenCartera.kind === 'CardPayment' && origenCartera.flow === 'Inflow') ||
          (origenCartera.kind === 'LoanRepayment' && origenCartera.flow === 'None')) &&
        [cargoCartera, origenCartera].every((pata) =>
          ['nuevo', 'enlaza', 'duplicado'].includes(estados.get(clave('movements', pata.ref))?.estado ?? ''),
        );
      if (parejaCartera && cargoCartera && origenCartera) {
        // La vista previa del API valida el equivalente en base. No exigir igualdad nominal
        // de monedas distintas ni presentar este traslado de deuda como un gasto.
        origen = tarjeta(cargoCartera);
        destino =
          origenCartera.kind === 'CardPayment'
            ? tarjeta(origenCartera)
            : punto('obligations', origenCartera.obligationRef);
        vinculo = 'Compra de cartera vinculada';
        if (f === cargoCartera) {
          dato('Fecha de corte', f.balanceTransferCutoff);
          const saldoOrigen = (valor: unknown) =>
            textoDe(valor) ? [textoDe(origenCartera.currency), textoDe(valor)].filter(Boolean).join(' ') : '';
          dato('Saldo de origen al corte', saldoOrigen(f.sourceOutstanding));
          dato('Capital de origen al corte', saldoOrigen(f.sourcePrincipal));
          dato('Interés de origen al corte', saldoOrigen(f.sourceInterest));
          dato('Referencia de la operación', f.operationRef);
        }
      } else if (tipo === 'CardBalanceTransfer') {
        // Una pata aislada o inválida nunca equivale a un gasto ni a una operación conciliada.
        origen = medio;
        vinculo = 'Compra de cartera sin pareja validada';
      } else if (tipo === 'Income' || tipo === 'OpeningBalance') {
        origen = contra ?? categoria(f) ?? ingreso;
        destino = medio;
      } else if (['TransferOut', 'TransferIn', 'CardPayment', 'CardCashAdvance'].includes(tipo) && par) {
        const otro = cuenta(par) ?? tarjeta(par);
        const entrada = tipo === 'TransferIn' || f.flow === 'Inflow' || (tipo === 'CardPayment' && !f.accountRef);
        [origen, destino] = entrada ? [otro, medio] : [medio, otro];
        vinculo = 'Operación vinculada';
      } else if (tipo.startsWith('Loan')) {
        const deuda = punto('obligations', f.obligationRef);
        [origen, destino] = f.flow === 'Inflow' ? [contra ?? deuda, medio] : [medio, contra ?? deuda];
        vinculo = deuda?.etiqueta ?? '';
      } else if (tipo.startsWith('Card') || tipo === 'Expense') {
        origen = medio;
        destino = contra ?? categoria(f) ?? gasto;
        const compra = punto('movements', f.purchaseRef);
        const partes = lista(f.shares)
          .map((parte) => punto('people', parte.counterpartyRef)?.etiqueta)
          .filter(Boolean);
        vinculo = compra ? 'Compra: ' + compra.etiqueta : partes.length ? 'Compartida con: ' + partes.join(', ') : '';
      } else {
        [origen, destino] = f.flow === 'Inflow' ? [contra, medio] : [medio, contra];
      }
    } else if (f && r.coleccion === 'cards') {
      origen = punto('people', f.issuerRef);
      destino = punto('cards', f.ref);
      vinculo = origen ? 'Entidad emisora' : '';
    } else if (f && r.coleccion === 'investments') {
      origen = punto('people', f.institutionRef);
      destino = punto('investments', f.ref);
      vinculo = origen
        ? 'Entidad vinculada'
        : textoDe(f.institution)
          ? 'Institución informada: ' + textoDe(f.institution) + ' (sin vínculo)'
          : '';
    } else if (f && r.coleccion === 'obligations') {
      origen = persona(f);
      destino = punto('obligations', f.ref);
      vinculo = 'Contraparte del préstamo';
    } else if (f && r.coleccion === 'obligations.entries' && padre) {
      origen = punto('obligations', padre.ref);
      destino = punto('movements', f.movementRef);
      vinculo = 'Movimiento asociado';
      if (f.movementRef) monto = undefined; // No repetir como flujo el mismo abono.
    } else if (f && r.coleccion === 'investments.operations' && padre) {
      const inversion = punto('investments', padre.ref),
        medio = cuenta(f);
      [origen, destino] = ['Withdrawal', 'Sell', 'Dividend'].includes(tipo) ? [inversion, medio] : [medio, inversion];
      vinculo = 'Operación de inversión';
    } else if (f && r.coleccion === 'budgets') {
      monto = f.monthlyLimit;
      relacion('Categoría', categoria(f));
    } else if (f && r.coleccion === 'recurrences') {
      relacion('Cuenta', cuenta(f));
      relacion('Tarjeta', tarjeta(f));
      relacion('Categoría', categoria(f));
      relacion('Persona o entidad', persona(f));
      relacion('Deuda', punto('obligations', f.obligationRef));
      relacion('Inversión', punto('investments', f.positionRef));
      const frecuencia = frecuencias[textoDe(f.frequency)];
      if (frecuencia) {
        const intervalo = Number(f.interval);
        const descripcion = intervalo > 1 ? 'Cada ' + intervalo + ' ' + frecuencia[1] : frecuencia[0];
        dato('Frecuencia', descripcion);
        vinculo = 'Frecuencia: ' + descripcion;
      }
      dato('Inicio', f.start);
      dato('Fin', f.end);
    } else if (f && r.coleccion === 'investments.valuations' && padre) {
      relacion('Inversión', punto('investments', padre.ref));
      dato('Fecha de corte', f.date);
      dato('Fuente', fuentes[textoDe(f.source)]);
      dato('Referencia de la fuente', f.reference);
    }
    const valor = textoDe(monto);
    const moneda = textoDe(f?.currency ?? padre?.currency);
    const num = Number(valor);
    const obligacion = f?.obligationRef ? originales.get(clave('obligations', f.obligationRef))?.fila : undefined;
    const movimientoAsociado = f?.movementRef ? originales.get(clave('movements', f.movementRef))?.fila : undefined;
    const compraVinculada = f?.purchaseRef ? originales.get(clave('movements', f.purchaseRef))?.fila : undefined;
    const personas = [
      ...new Set(
        [
          r.coleccion === 'people' ? r.ref : '',
          clave('people', f?.counterpartyRef),
          clave('people', f?.issuerRef),
          clave('people', f?.institutionRef),
          clave('people', padre?.counterpartyRef),
          clave('people', padre?.institutionRef),
          clave('people', obligacion?.counterpartyRef),
          clave('people', movimientoAsociado?.counterpartyRef),
          clave('people', compraVinculada?.counterpartyRef),
          ...lista(f?.shares).map((p) => clave('people', p.counterpartyRef)),
          ...lista(compraVinculada?.shares).map((p) => clave('people', p.counterpartyRef)),
        ].filter(Boolean),
      ),
    ];
    const monedaNormalizada = moneda.toUpperCase();
    const importe = valor
      ? [monedaNormalizada, Number.isFinite(num) ? formato.format(num) : valor].filter(Boolean).join(' ')
      : '';
    if (f && r.coleccion === 'budgets') dato('Límite mensual', importe);
    if (f && r.coleccion === 'recurrences') dato('Importe programado', importe);
    if (f && r.coleccion === 'investments.valuations') dato('Valor al corte', importe);
    return {
      ...r,
      fecha: textoDe(f?.date ?? f?.openedOn ?? f?.start),
      concepto:
        tipo === 'CardPayment' && (!textoDe(f?.description).trim() || /\bundefined\b/i.test(textoDe(f?.description)))
          ? 'Pago de tarjeta' + (destino ? ' · ' + destino.etiqueta : '')
          : f && r.coleccion === 'investments.valuations'
            ? 'Valorización del ' + textoDe(f.date)
            : f && r.coleccion === 'obligations.entries' && clases[tipo]
              ? clases[tipo] + ' del ' + textoDe(f.date)
              : textoDe(f?.description ?? f?.name) || r.etiqueta,
      tipo: clases[tipo] ?? tipo,
      moneda: monedaNormalizada,
      personas,
      monto: importe,
      relaciones,
      datos,
      origen,
      destino,
      vinculo,
    };
  }
  const porRef = new Map(
    plan.registros.map((r) => {
      const ref = clave(r.coleccion, r.ref);
      return [ref, describir({ ...r, ref })] as const;
    }),
  );
  const grafo: Grafo = { nodos: [...plan.grafo.nodos], enlaces: [...plan.grafo.enlaces] };
  const nodos = new Set(grafo.nodos.map((n) => n.ref));
  const enlaces = new Set<string>();
  for (const [id, r] of estados) {
    const documental = tiposDocumentales[r.coleccion];
    if (!['nuevo', 'enlaza'].includes(r.estado) && !(documental && r.estado === 'duplicado')) continue;
    const tipo =
      documental || (r.coleccion === 'obligations' ? 'loan' : r.coleccion === 'investments' ? 'investment' : '');
    if (!tipo || nodos.has(id)) continue;
    const fila = porRef.get(id);
    const prefijo = documental === 'budget' ? 'Presupuesto · ' : documental === 'recurrence' ? 'Recurrencia · ' : '';
    grafo.nodos.push({
      ref: id,
      etiqueta: documental ? prefijo + (fila?.concepto || r.etiqueta) : r.etiqueta,
      tipo,
      saldoHoy: null,
      saldoDespues: null,
      moneda: fila?.moneda ?? '',
      entra: '0',
      sale: '0',
    });
    nodos.add(id);
  }
  function vincular(a: string, b: string, tipo: string) {
    const id = a + '>' + b + ':' + tipo;
    if (a === b || !nodos.has(a) || !nodos.has(b) || enlaces.has(id)) return;
    enlaces.add(id);
    grafo.enlaces.push({ desde: a, hacia: b, tipo, monto: '', moneda: '' });
  }
  for (const [id, r] of estados) {
    if (tiposDocumentales[r.coleccion] && nodos.has(id))
      for (const relacion of porRef.get(id)?.relaciones ?? []) vincular(id, relacion.extremo.ref, relacion.etiqueta);
    if (!['nuevo', 'enlaza'].includes(r.estado)) continue;
    const p = originales.get(id),
      f = p?.fila;
    if (!f) continue;
    if (r.coleccion === 'cards') vincular(clave('people', f.issuerRef), id, 'emisor');
    if (r.coleccion === 'movements' && f.kind === 'CardPurchase') {
      for (const parte of lista(f.shares))
        vincular(clave('cards', f.cardRef), clave('people', parte.counterpartyRef), 'compra compartida');
    }
    if (r.coleccion === 'obligations') {
      vincular(clave('people', f.counterpartyRef), id, 'contraparte');
      vincular(clave('accounts', f.accountRef), id, 'cuenta asociada');
    }
    if (r.coleccion === 'investments') {
      vincular(clave('people', f.institutionRef), id, 'entidad de la inversión');
    }
    if (r.coleccion === 'investments.operations' && p.superior) {
      const op = porRef.get(id);
      if (
        op?.origen &&
        op.destino &&
        nodos.has(op.origen.ref) &&
        nodos.has(op.destino.ref) &&
        op.moneda &&
        /^\d+(?:\.\d+)?$/.test(textoDe(f.amount))
      ) {
        grafo.enlaces.push({
          desde: op.origen.ref,
          hacia: op.destino.ref,
          tipo: op.tipo,
          monto: textoDe(f.amount),
          moneda: op.moneda,
        });
      }
    }
  }
  const detallesPorRef = new Map<string, MovimientoVista>();
  for (const detalle of plan.detalles)
    for (const m of detalle.movimientos) {
      if (!detallesPorRef.has(m.ref)) detallesPorRef.set(m.ref, m);
    }
  const declaradosPorPrestamo = new Map<string, Set<string>>();
  for (const { fila, clase } of originales.values()) {
    if (clase !== 'movements' || !fila.obligationRef) continue;
    const id = clave('obligations', fila.obligationRef);
    const refs = declaradosPorPrestamo.get(id) ?? new Set<string>();
    refs.add(textoDe(fila.ref));
    declaradosPorPrestamo.set(id, refs);
  }
  const decimal = /^-?\d+(?:\.\d+)?$/;
  for (const [id, registro] of estados) {
    if (registro.coleccion !== 'obligations' || !['nuevo', 'enlaza', 'duplicado'].includes(registro.estado)) continue;
    const fila = originales.get(id)?.fila;
    if (!fila) continue;
    const asientosDeclarados = lista(fila.entries);
    const asientos = asientosDeclarados.filter((a) => estados.has(clave('obligations.entries', a.ref)));
    const moneda = textoDe(fila.currency);
    const refs = new Set<string>(declaradosPorPrestamo.get(id) ?? []);
    for (const a of asientos) if (a.movementRef) refs.add(textoDe(a.movementRef));
    const movimientos: MovimientoVista[] = [];
    for (const ref of refs) {
      const k = clave('movements', ref);
      const origen = originales.get(k)?.fila;
      const movimiento = estados.get(k);
      if (!origen || !movimiento || movimiento.estado === 'error') continue;
      const m = detallesPorRef.get(ref);
      const monto = textoDe(origen.amount);
      if (!decimal.test(monto)) continue;
      movimientos.push({
        ref,
        fecha: textoDe(origen.date),
        clase: textoDe(origen.kind),
        monto,
        moneda: textoDe(origen.currency) || moneda,
        descripcion: textoDe(origen.description) || movimiento.etiqueta,
        contraparte: persona(origen)?.etiqueta ?? persona(fila)?.etiqueta ?? '',
        sentido: origen.flow === 'Inflow' ? 'entra' : origen.flow === 'Outflow' ? 'sale' : 'neutro',
        estado: movimiento.estado,
        saldoPendiente: m?.saldoPendiente ?? null,
        interes: m?.interes,
        cuotas: m?.cuotas,
        cuotasPagadas: m?.cuotasPagadas,
      });
    }
    movimientos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.ref.localeCompare(b.ref));
    const contabilizables =
      asientos.length === asientosDeclarados.length &&
      asientos.every((a) => {
        const registroAsiento = estados.get(clave('obligations.entries', a.ref));
        return registroAsiento && registroAsiento.estado !== 'error' && decimal.test(textoDe(a.principalDelta));
      });
    const variaciones = asientos.map((a) => textoDe(a.principalDelta));
    const pagos = asientos.filter((a) => a.type === 'Payment').map((a) => textoDe(a.principalDelta));
    const tiposClaros = asientos.every((a) =>
      ['Disbursement', 'Payment', 'Charge', 'Interest', 'Adjustment'].includes(textoDe(a.type)),
    );
    const signoContrario = (v: string) => (v.startsWith('-') ? v.slice(1) : v === '0' ? '0' : '-' + v);
    prestamos.set(id, {
      contraparte: persona(fila)?.etiqueta ?? '',
      cuenta: cuenta(fila)?.etiqueta ?? '',
      fecha: textoDe(fila.openedOn),
      vence: textoDe(fila.dueOn),
      moneda,
      principal: textoDe(fila.principal),
      direccion:
        fila.direction === 'Payable' ? 'Por pagar' : fila.direction === 'Receivable' ? 'Por cobrar' : 'Préstamo',
      capitalPendiente:
        registro.estado === 'nuevo' && contabilizables && tiposClaros && asientos.some((a) => a.type === 'Disbursement')
          ? sumar(variaciones)
          : null,
      abonosCapital: contabilizables && pagos.length ? sumar(pagos.map(signoContrario)) : null,
      movimientos,
    });
  }
  for (const [id, registro] of estados) {
    if (registro.coleccion !== 'investments' || !['nuevo', 'enlaza', 'duplicado'].includes(registro.estado)) continue;
    const fila = originales.get(id)?.fila;
    if (!fila) continue;
    const moneda = textoDe(fila.currency);
    const registrosVisibles = (sub: string) =>
      lista(fila[sub]).filter((hijo) =>
        ['nuevo', 'enlaza', 'duplicado'].includes(estados.get(clave('investments.' + sub, hijo.ref))?.estado ?? ''),
      );
    const movimientos: OperacionInversionVista[] = registrosVisibles('operations')
      .flatMap((op) => {
        const detalle = porRef.get(clave('investments.operations', op.ref));
        const monto = textoDe(op.amount);
        if (!detalle || !decimal.test(monto)) return [];
        const sentido = op.accountRef
          ? ['Withdrawal', 'Sell', 'Dividend'].includes(textoDe(op.type))
            ? 'sale'
            : 'entra'
          : 'neutro';
        return [
          {
            ref: textoDe(op.ref),
            fecha: detalle.fecha,
            clase: textoDe(op.type),
            monto,
            moneda: detalle.moneda || moneda,
            descripcion: detalle.concepto,
            contraparte: '',
            sentido,
            estado: detalle.estado,
            saldoPendiente: null,
            origen: detalle.origen,
            destino: detalle.destino,
          },
        ];
      })
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.ref.localeCompare(b.ref));
    const montos = (tipo: string) =>
      sumar(
        movimientos
          .filter((m) => m.clase === tipo && m.moneda.toUpperCase() === moneda.toUpperCase())
          .map((m) => m.monto),
      );
    const ultimoCorte = registrosVisibles('valuations')
      .map((v) => ({ fecha: textoDe(v.date), valor: textoDe(v.value) }))
      .filter((v) => v.fecha && decimal.test(v.valor))
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    inversiones.set(id, {
      moneda,
      movimientos,
      ultimoCorte,
      entidad: punto('people', fila.institutionRef)?.etiqueta ?? '',
      aportes: montos('Contribution'),
      retiros: montos('Withdrawal'),
    });
  }
  return { porRef, grafo, prestamos, inversiones };
}
