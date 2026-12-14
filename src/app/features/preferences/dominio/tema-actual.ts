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

function modoDe(entrada: EntradaDeTema): ModoDeTema {
  if (entrada.custom) return esColorOscuro(entrada.background) ? 'dark' : 'light';
  if (entrada.theme === 'system' || entrada.theme === 'light' || entrada.theme === 'dark') return entrada.theme;
  return PRESETS_OSCUROS.includes(entrada.theme) ? 'dark' : 'light';
}

export function describirTema(entrada: EntradaDeTema, nombreDePreset: (clave: string) => string): TemaActual {
  const nombre = entrada.custom ? entrada.name : nombreDePreset(entrada.theme);
  return { nombre, modo: modoDe(entrada) };
}
