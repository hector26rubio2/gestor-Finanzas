import { esColorOscuro } from '@core/state';

export type ModoDeTema = 'light' | 'dark' | 'system';

export interface EntradaDeTema {
  theme: string;
  custom: boolean;
  name: string;
  background: string;
}

export interface TemaActual {
  nombre: string;
  modo: ModoDeTema;
}

const PRESETS_OSCUROS: readonly string[] = ['ocean', 'berry'];
const PRESETS_VALIDOS: readonly string[] = ['system', 'light', 'dark', 'ocean', 'sand', 'berry'];

export function presetVisible(theme: string): string {
  return PRESETS_VALIDOS.includes(theme) ? theme : 'light';
}

function modoDe(entrada: EntradaDeTema): ModoDeTema {
  if (entrada.custom) return esColorOscuro(entrada.background) ? 'dark' : 'light';
  if (entrada.theme === 'system' || entrada.theme === 'light' || entrada.theme === 'dark') return entrada.theme;
  return PRESETS_OSCUROS.includes(entrada.theme) ? 'dark' : 'light';
}

export function describirTema(entrada: EntradaDeTema, nombreDePreset: (clave: string) => string): TemaActual {
  const nombre = entrada.custom ? entrada.name : nombreDePreset(presetVisible(entrada.theme));
  return { nombre, modo: modoDe(entrada) };
}
