export type TonoDeMuestra = 'acento' | 'exito' | 'peligro' | 'aviso';

export interface MuestraDeSeccion {
  readonly texto: string;
  readonly tono: TonoDeMuestra;
}

export interface EntradaDeMuestras {
  readonly categorias: readonly { readonly name: string; readonly percent: number }[];
  readonly serie: readonly { readonly month: string; readonly net: number }[];
  readonly deudaTotal: number;
  readonly patrimonioNeto: number | null;
  readonly hallazgos: number;
  readonly dinero: (valor: number) => string;
  readonly textoDeHallazgos: (cantidad: number) => string;
  readonly sinDato: string;
}

export interface MuestrasDeSecciones {
  readonly categorias: MuestraDeSeccion;
  readonly tendencia: MuestraDeSeccion;
  readonly deuda: MuestraDeSeccion;
  readonly patrimonio: MuestraDeSeccion;
  readonly hallazgos: MuestraDeSeccion;
}

const tonoDeSigno = (valor: number): TonoDeMuestra => (valor < 0 ? 'peligro' : 'exito');

export function muestrasDeSecciones(entrada: EntradaDeMuestras): MuestrasDeSecciones {
  const mayor = entrada.categorias[0];
  const ultimo = entrada.serie[entrada.serie.length - 1];
  return {
    categorias: {
      texto: mayor ? `${mayor.name} ${mayor.percent} %` : entrada.sinDato,
      tono: 'acento',
    },
    tendencia: ultimo
      ? { texto: `${ultimo.month} ${entrada.dinero(ultimo.net)}`, tono: tonoDeSigno(ultimo.net) }
      : { texto: entrada.sinDato, tono: 'acento' },
    deuda: { texto: entrada.dinero(entrada.deudaTotal), tono: entrada.deudaTotal > 0 ? 'aviso' : 'exito' },
    patrimonio:
      entrada.patrimonioNeto === null
        ? { texto: entrada.sinDato, tono: tonoDeSigno(0) }
        : { texto: entrada.dinero(entrada.patrimonioNeto), tono: tonoDeSigno(entrada.patrimonioNeto) },
    hallazgos: { texto: entrada.textoDeHallazgos(entrada.hallazgos), tono: 'acento' },
  };
}
