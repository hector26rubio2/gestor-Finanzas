import { InjectionToken, signal } from '@angular/core';

export interface TemaPropio {
  name: string;
  primary: string;
  secondary: string;
  text: string;
  surface: string;
  border: string;
  background: string;
  radius: number;
}

export interface Preferences {
  theme: 'system' | 'light' | 'dark' | 'ocean' | 'sand' | 'berry';
  accent: string;
  font: string;
  locale: string;
  density: 'comfortable' | 'compact';
  radius: number;
  name: string;
  primary: string;
  secondary: string;
  text: string;
  surface: string;
  border: string;
  background: string;
  custom: boolean;
  customSaved?: TemaPropio;
}
export const IDIOMAS_ADMITIDOS = ['es-CO', 'en-US', 'pt-BR', 'fr-FR'] as const;

export function idiomaInicial(preferidos: readonly string[] = navigator.languages ?? []): string {
  for (const preferido of preferidos) {
    const exacto = IDIOMAS_ADMITIDOS.find((idioma) => idioma.toLowerCase() === preferido.toLowerCase());
    if (exacto) return exacto;
    const mismoIdioma = IDIOMAS_ADMITIDOS.find(
      (idioma) => idioma.split('-')[0] === preferido.split('-')[0].toLowerCase(),
    );
    if (mismoIdioma) return mismoIdioma;
  }
  return IDIOMAS_ADMITIDOS[0];
}

export const PREFERENCES = new InjectionToken('Preferences', {
  providedIn: 'root',
  factory: () =>
    signal<Preferences>({
      theme: 'system',
      accent: '#6234e0',
      font: 'Public Sans, system-ui, sans-serif',
      locale: idiomaInicial(),
      density: 'comfortable',
      radius: 14,
      name: 'Violeta',
      primary: '#6234e0',
      secondary: '#d97706',
      text: '#1e1b2e',
      surface: '#ffffff',
      border: '#e2e0eb',
      background: '#f6f5fb',
      custom: false,
    }),
});
