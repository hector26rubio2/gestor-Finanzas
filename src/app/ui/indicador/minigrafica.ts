export interface RutasDeMinigrafica {
  linea: string;
  area: string;
}

const REDONDEO = 100;
const redondear = (valor: number) => Math.round(valor * REDONDEO) / REDONDEO;

export function rutasDeMinigrafica(
  serie: readonly number[],
  ancho: number,
  alto: number,
  margen = 2,
): RutasDeMinigrafica | null {
  const validos = serie.filter((valor) => Number.isFinite(valor));
  if (validos.length < 2) return null;
  const minimo = Math.min(...validos);
  const maximo = Math.max(...validos);
  const rango = maximo - minimo;
  const util = alto - margen * 2;
  const paso = ancho / (validos.length - 1);
  const puntos = validos.map((valor, indice) => ({
    x: redondear(indice * paso),
    y: redondear(rango === 0 ? alto / 2 : margen + util - ((valor - minimo) / rango) * util),
  }));
  const linea = puntos.map((punto, indice) => `${indice === 0 ? 'M' : 'L'}${punto.x} ${punto.y}`).join(' ');
  const ultimo = puntos[puntos.length - 1];
  return { linea, area: `${linea} L${ultimo.x} ${alto} L0 ${alto} Z` };
}
