import { addMonthsToIso } from '@core/utils';
import { proyectarLiquidez, type MesDeLiquidez, type PartidaDeLiquidez } from './liquidez-del-plan';

const centavos = (n: number) => Math.round(n * 100);
const dinero = (n: number) => n / 100;

export function alertasDeVencimiento(saldoInicial: number, partidas: readonly PartidaDeLiquidez[]) {
  let saldo = centavos(saldoInicial);
  const fechadas = partidas
    .filter((p) => typeof p.fecha === 'string' && Number.isFinite(p.monto))
    .sort((a, b) => a.fecha!.localeCompare(b.fecha!) || a.monto - b.monto || a.id.localeCompare(b.id));
  return {
    sinFecha: partidas.length - fechadas.length,
    vencimientos: fechadas.flatMap((p) => {
      const monto = centavos(p.monto);
      const saldoAntes = saldo;
      saldo += monto;
      if (monto >= 0 || saldo >= 0) return [];
      return [
        {
          id: p.id,
          nombre: p.nombre,
          fecha: p.fecha!,
          fechaOrigen: p.fechaOrigen ?? p.fecha!,
          monto: dinero(-monto),
          faltante: dinero(Math.max(0, -monto - Math.max(0, saldoAntes))),
          saldoProyectado: dinero(saldo),
        },
      ];
    }),
  };
}

export type SupuestoDelPlan = 'ingresos' | 'cobros' | 'imprevisto';
export function probarEstres(
  disponible: number,
  meses: readonly MesDeLiquidez[],
  supuesto: SupuestoDelPlan,
  mesAfectado: string,
  impacto: number,
  etiqueta: string,
): MesDeLiquidez[] {
  const importe = Number.isFinite(impacto) ? Math.max(0, impacto) : 0;
  const cambios = new Map<string, PartidaDeLiquidez[]>();
  const sumar = (id: string, partida: PartidaDeLiquidez, monto: number) => {
    if (monto !== 0)
      cambios.set(id, [
        ...(cambios.get(id) ?? []),
        { id: id + ':' + partida.id, origen: 'propuesta', nombre: partida.nombre, monto },
      ]);
  };
  for (const mes of meses) {
    if (supuesto === 'imprevisto') {
      if (mes.id === mesAfectado)
        sumar(mes.id, { id: 'imprevisto', monto: -importe, nombre: etiqueta, origen: 'propuesta' }, -importe);
      continue;
    }
    for (const p of mes.partidas) {
      if (p.monto <= 0) continue;
      if (supuesto === 'ingresos' && (p.origen === 'recurrente' || p.origen === 'historial'))
        sumar(mes.id, p, -dinero(centavos((p.monto * Math.min(100, importe)) / 100)));
      if (supuesto === 'cobros' && p.origen === 'cobro' && mes.id === mesAfectado) {
        sumar(mes.id, p, -p.monto);
        sumar(addMonthsToIso(mes.id + '-01', 1).slice(0, 7), p, p.monto);
      }
    }
  }
  return proyectarLiquidez(
    disponible,
    meses.map((m) => ({
      id: m.id,
      partidas: m.partidas,
      cambios: cambios.get(m.id) ?? [],
    })),
  );
}

export function cajaPorSemana(
  mes: string,
  partidaDelMes: readonly PartidaDeLiquidez[],
  apertura: number,
  desde?: string,
) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return [];
  const [anio, numero] = mes.split('-').map(Number);
  const iso = (d: number) => new Date(Date.UTC(anio, numero - 1, d)).toISOString().slice(0, 10);
  const ultimo = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
  const inicio = desde?.startsWith(mes) ? Number(desde.slice(-2)) : 1;
  if (inicio < 1 || inicio > ultimo) return [];
  let saldo = centavos(apertura);
  const filas = [];
  for (let dia = inicio; dia <= ultimo;) {
    const diaSemana = new Date(Date.UTC(anio, numero - 1, dia)).getUTCDay();
    const domingo = Math.min(ultimo, dia + ((7 - diaSemana) % 7));
    const inicioIso = iso(dia);
    const finIso = iso(domingo);
    const partidas = partidaDelMes.filter(
      (p) => p.fecha && p.fecha >= inicioIso && p.fecha <= finIso && Number.isFinite(p.monto),
    );
    const entradas = partidas.reduce((s, p) => s + Math.max(0, centavos(p.monto)), 0);
    const salidas = partidas.reduce((s, p) => s + Math.max(0, -centavos(p.monto)), 0);
    const alertas = alertasDeVencimiento(dinero(saldo), partidas).vencimientos;
    saldo += entradas - salidas;
    filas.push({
      inicio: inicioIso,
      fin: finIso,
      entradas: dinero(entradas),
      salidas: dinero(salidas),
      saldo: dinero(saldo),
      alertas,
      partidas,
    });
    dia = domingo + 1;
  }
  return filas;
}
