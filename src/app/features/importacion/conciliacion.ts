import type { Fila, Plan } from './borrador';

type Nodo = Plan['grafo']['nodos'][number];
type Movimiento = Plan['detalles'][number]['movimientos'][number];

// Los importes llegan como decimales de .NET. Conservar la escala sin pasar por coma flotante.
export function sumar(importes: string[]): string {
  const escala = importes.reduce((max, v) => Math.max(max, v.split('.')[1]?.length ?? 0), 0);
  const total = importes.reduce((suma, valor) => {
    const [entero, fraccion = ''] = valor.split('.');
    return suma + BigInt(entero + fraccion.padEnd(escala, '0'));
  }, 0n);
  if (!escala) return String(total);
  const digitos = String(total < 0n ? -total : total).padStart(escala + 1, '0');
  const decimal = digitos.slice(-escala).replace(/0+$/, '');
  return (total < 0n ? '-' : '') + digitos.slice(0, -escala) + (decimal ? '.' + decimal : '');
}

export function conciliaSaldo(nodo: Nodo): boolean {
  const tarjeta = nodo.ref.startsWith('cards:');
  if (!tarjeta && !nodo.ref.startsWith('accounts:')) return true;
  const { saldoHoy, saldoDespues, entra, sale } = nodo;
  if (saldoHoy == null || saldoDespues == null) return false;
  if (![saldoHoy, saldoDespues, entra, sale].every((v) => /^-?\d+(?:\.\d+)?$/.test(v))) return false;
  return sumar([saldoHoy, tarjeta ? sale : entra]) === sumar([saldoDespues, tarjeta ? entra : sale]);
}

export function subtotales(movimientos: Movimiento[]) {
  const grupos = new Map<string, { movimiento: Movimiento; importes: string[] }>();
  for (const movimiento of movimientos) {
    const { moneda, clase, sentido, estado, monto } = movimiento;
    const clave = JSON.stringify([moneda, clase, sentido, estado]);
    const grupo = grupos.get(clave) ?? { movimiento, importes: [] as string[] };
    grupo.importes.push(monto);
    grupos.set(clave, grupo);
  }
  return [...grupos.values()].map(({ movimiento, importes }) => ({
    ...movimiento,
    cantidad: importes.length,
    total: sumar(importes),
  }));
}

// El capital inicial y las variaciones son conceptos distintos. No sumar el
// desembolso al principal declarado ni contar las transferencias como ingreso.
export function desgloseDelLote(documento: Fila, registros: Plan['registros'], modo: 'deudas' | 'componentes') {
  const visibles = new Set(registros.filter((r) => r.estado === 'nuevo').map((r) => r.ref));
  const grupos = new Map<string, Map<string, string[]>>();
  function agregar(moneda: unknown, nombre: string, importe: unknown) {
    if (typeof moneda !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(String(importe))) return;
    const clave = moneda.toUpperCase();
    const datos = grupos.get(clave) ?? new Map<string, string[]>();
    const importes = datos.get(nombre) ?? [];
    importes.push(String(importe));
    datos.set(nombre, importes);
    grupos.set(clave, datos);
  }
  const filas = (datos: unknown): Fila[] => (Array.isArray(datos) ? datos : []);
  for (const deuda of filas(documento['obligations'])) {
    const moneda = deuda['currency'];
    if (modo === 'deudas') {
      if (!visibles.has('obligations:' + deuda['ref'])) continue;
      if (deuda['direction'] === 'Receivable') agregar(moneda, 'Por cobrar', deuda['principal']);
      if (deuda['direction'] === 'Payable') agregar(moneda, 'Por pagar', deuda['principal']);
    } else {
      for (const entrada of filas(deuda['entries'])) {
        if (!visibles.has('obligations.entries:' + entrada['ref'])) continue;
        agregar(moneda, 'Variación de capital', entrada['principalDelta']);
        agregar(moneda, 'Variación de intereses', entrada['interestDelta']);
      }
    }
  }
  if (modo === 'componentes') {
    for (const m of filas(documento['movements'])) {
      if (!visibles.has('movements:' + m['ref'])) continue;
      const importe = m['reversalOfRef'] ? '-' + m['amount'] : m['amount'];
      if (m['kind'] === 'CardInterest') agregar(m['currency'], 'Intereses de tarjeta registrados', importe);
      if (m['kind'] === 'CardFee') agregar(m['currency'], 'Cargos de tarjeta', importe);
    }
  }
  return Array.from(grupos, ([moneda, datos]) => {
    const valores = Array.from(datos, ([nombre, importes]) => ({ nombre, valor: sumar(importes) }));
    const maximo = Math.max(...valores.map((v) => Math.abs(Number(v.valor)))) || 1;
    return { moneda, barras: valores.map((v) => ({ ...v, ancho: (Math.abs(Number(v.valor)) * 100) / maximo })) };
  });
}
