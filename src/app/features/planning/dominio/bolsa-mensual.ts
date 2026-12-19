export type DestinoDelSobrante = 'deuda' | 'compra' | 'vacaciones' | 'inversion';
export interface MetaDeReparto {
  id: string;
  nombre?: string;
  destino: Exclude<DestinoDelSobrante, 'deuda'>;
  objetivo: number;
  aporte: number;
  mesDeUso?: string;
}
export interface AporteExtraordinario {
  mes: string;
  monto: number;
  disponibleEnOrigen: number;
}
interface ParametrosDeBolsa {
  colchon: number;
  desdeMes?: string;
  topeAbono: number;
  deudaPrimero: boolean;
  metas: readonly MetaDeReparto[];
  extraordinario?: AporteExtraordinario;
}
const enCentavos = (monto: number) => (Number.isFinite(monto) ? Math.round(monto * 100) : 0);
const positivo = (monto: number) => Math.max(0, enCentavos(monto));

/** El dinero apartado sigue en caja, pero no vuelve a estar disponible para repartir. */
export function distribuirBolsaMensual(
  disponibleInicial: number,
  base: readonly { id: string; flujo: number }[],
  opciones: ParametrosDeBolsa,
) {
  let caja = enCentavos(disponibleInicial);
  const colchon = positivo(opciones.colchon);
  const reservas = new Map<string, number>();
  const completadas = new Set<string>();
  const metas = [...new Map(opciones.metas.map((meta) => [meta.id, meta])).values()];
  const reservado = () => [...reservas.values()].reduce((a, b) => a + b, 0);

  return base.map(({ id, flujo }) => {
    const flujoMes = enCentavos(flujo);
    caja += flujoMes;
    const cajaTrasObligaciones = caja;
    const faltanteObligaciones = Math.max(0, -caja);
    let bolsa = Math.max(0, Math.min(flujoMes, caja - reservado() - colchon));
    const sobrante = bolsa;
    const activo = !opciones.desdeMes || id >= opciones.desdeMes;
    const fechaExtra = opciones.extraordinario?.mes;
    const mesExtra = fechaExtra && opciones.desdeMes && fechaExtra < opciones.desdeMes ? opciones.desdeMes : fechaExtra;
    const extra = activo && mesExtra === id ? opciones.extraordinario : undefined;
    const limiteExtra = extra ? positivo(extra.monto) : 0;
    const extraordinario = extra
      ? Math.max(0, Math.min(limiteExtra, positivo(extra.disponibleEnOrigen), caja - reservado() - colchon))
      : 0;
    caja -= extraordinario;
    bolsa = Math.min(bolsa, Math.max(0, caja - reservado() - colchon));
    const destinoDeuda = () => {
      const solicitado = activo ? positivo(opciones.topeAbono) : 0;
      const aplicado = Math.min(bolsa, solicitado);
      bolsa -= aplicado;
      caja -= aplicado;
      return { aplicado, faltante: solicitado - aplicado };
    };
    let deuda = opciones.deudaPrimero ? destinoDeuda() : null;
    const aportes = (activo ? metas : []).flatMap((meta) => {
      if (completadas.has(meta.id) || (meta.mesDeUso && id > meta.mesDeUso)) return [];
      const pendiente = Math.max(0, positivo(meta.objetivo) - (reservas.get(meta.id) ?? 0));
      const pedido = Math.min(positivo(meta.aporte), pendiente);
      const aporte = Math.min(pedido, bolsa);
      bolsa -= aporte;
      const total = (reservas.get(meta.id) ?? 0) + aporte;
      reservas.set(meta.id, total);
      return [
        {
          id: meta.id,
          destino: meta.destino,
          aporte: aporte / 100,
          acumulado: total / 100,
          faltante: (pedido - aporte) / 100,
        },
      ];
    });
    deuda ??= destinoDeuda();
    const usos = (activo ? metas : []).flatMap((meta) => {
      if (meta.mesDeUso !== id || completadas.has(meta.id)) return [];
      const total = reservas.get(meta.id) ?? 0;
      const objetivo = positivo(meta.objetivo);
      if (total < objetivo || caja < objetivo)
        return [{ id: meta.id, monto: 0, faltante: Math.max(0, objetivo - Math.min(total, caja)) / 100 }];
      caja -= objetivo;
      reservas.delete(meta.id);
      completadas.add(meta.id);
      return [{ id: meta.id, monto: objetivo / 100, faltante: 0 }];
    });
    const noAsignado = Math.max(0, Math.min(bolsa, caja - reservado() - colchon));
    return {
      id,
      cajaTrasObligaciones: cajaTrasObligaciones / 100,
      caja: caja / 100,
      sobrante: sobrante / 100,
      reservado: reservado() / 100,
      noAsignado: noAsignado / 100,
      cajaLibre: Math.max(0, caja - reservado() - colchon) / 100,
      faltanteObligaciones: faltanteObligaciones / 100,
      debajoDelColchon: Math.max(0, colchon + reservado() - caja) / 100,
      abono: deuda.aplicado / 100,
      faltanteAbono: deuda.faltante / 100,
      extraordinario: extraordinario / 100,
      faltanteExtraordinario: (limiteExtra - extraordinario) / 100,
      aportes,
      usos,
    };
  });
}

export const borradorInicialDelReparto = () => ({
  colchon: 0,
  tope: 0,
  peso: 50,
  deudaPrimero: true,
  cuenta: '',
  mes: '',
  extra: 0,
  grafica: 'deuda',
  estrategia: 'tasa',
  extracto: '',
  cuentaBimoneda: '',
  abonoBimoneda: 0,
});
export type BorradorDelReparto = ReturnType<typeof borradorInicialDelReparto>;
export const metasInicialesDelReparto = (): MetaDeReparto[] =>
  (['compra', 'vacaciones', 'inversion'] as const).map((destino) => ({ id: destino, destino, objetivo: 0, aporte: 0 }));

export function leerMetasDelReparto(valor: unknown): MetaDeReparto[] {
  if (!Array.isArray(valor)) return metasInicialesDelReparto();
  const aceptadas = new Map<string, MetaDeReparto>();
  for (const meta of valor.slice(0, 50)) {
    if (
      !meta ||
      typeof meta !== 'object' ||
      typeof meta.id !== 'string' ||
      !meta.id ||
      !['compra', 'vacaciones', 'inversion'].includes(meta.destino) ||
      !Number.isFinite(meta.objetivo) ||
      meta.objetivo < 0 ||
      !Number.isFinite(meta.aporte) ||
      meta.aporte < 0
    )
      continue;
    aceptadas.set(meta.id, {
      id: meta.id.slice(0, 100),
      destino: meta.destino,
      objetivo: meta.objetivo,
      aporte: meta.aporte,
      nombre: typeof meta.nombre === 'string' ? meta.nombre.trim().slice(0, 100) : undefined,
      mesDeUso:
        typeof meta.mesDeUso === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(meta.mesDeUso) ? meta.mesDeUso : undefined,
    });
  }
  return [...aceptadas.values()];
}

export function leerBorradorDelReparto(valor: Partial<BorradorDelReparto> | undefined): BorradorDelReparto {
  const defecto = borradorInicialDelReparto();
  if (!valor || typeof valor !== 'object') return defecto;
  const numero = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, n) : 0);
  const texto = (s: unknown) => (typeof s === 'string' ? s.slice(0, 120) : '');
  return {
    ...defecto,
    colchon: numero(valor.colchon),
    tope: numero(valor.tope),
    peso: valor.peso === undefined ? 50 : Math.min(100, numero(valor.peso)),
    deudaPrimero: valor.deudaPrimero !== false,
    cuenta: texto(valor.cuenta),
    mes: texto(valor.mes),
    extra: numero(valor.extra),
    extracto: texto(valor.extracto),
    cuentaBimoneda: texto(valor.cuentaBimoneda),
    abonoBimoneda: numero(valor.abonoBimoneda),
  };
}
