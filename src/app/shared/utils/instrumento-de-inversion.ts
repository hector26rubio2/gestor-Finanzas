import type { IconName } from '@ui/icon';

export interface PresentacionDeInstrumento {
  readonly icono: IconName;
  readonly tinte: string;
}

const FAMILIAS: readonly { readonly patron: RegExp; readonly presentacion: PresentacionDeInstrumento }[] = [
  { patron: /cdt|cdat|bono|deposito/, presentacion: { icono: 'bank', tinte: 'bg-info-soft text-primary' } },
  { patron: /accion|etf|stock|bolsa/, presentacion: { icono: 'trendUp', tinte: 'bg-success-soft text-success' } },
  { patron: /fondo|fund|fic/, presentacion: { icono: 'layers', tinte: 'bg-accent text-primary' } },
  { patron: /cripto|crypto|bitcoin|ether/, presentacion: { icono: 'coins', tinte: 'bg-warning-soft text-warning' } },
];

const OTRO: PresentacionDeInstrumento = { icono: 'portfolio', tinte: 'bg-muted text-muted-foreground' };

const sinTildes = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function presentacionDeInstrumento(instrumento: string): PresentacionDeInstrumento {
  const normalizado = sinTildes(instrumento);
  return FAMILIAS.find((familia) => familia.patron.test(normalizado))?.presentacion ?? OTRO;
}

export function etiquetaDeInstrumento(instrumento: string, t: (clave: string) => string, agrupado = false): string {
  const normalizado = sinTildes(instrumento.trim());
  if (normalizado === 'cdt') return t('form.management.instrument.cdt');
  if (['fondo', 'fund'].includes(normalizado))
    return t(agrupado ? 'portfolio.instrumentGroup.fund' : 'form.management.instrument.fund');
  if (['accion', 'acciones', 'stock', 'stocks'].includes(normalizado))
    return t(agrupado ? 'portfolio.instrumentGroup.stock' : 'form.management.instrument.stock');
  if (['criptoactivo', 'crypto', 'cryptocurrency'].includes(normalizado))
    return t(agrupado ? 'portfolio.instrumentGroup.crypto' : 'form.management.instrument.crypto');
  return instrumento;
}
