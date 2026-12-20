export interface Borrador {
  name: string;
  primary: string;
  secondary: string;
  text: string;
  surface: string;
  border: string;
  background: string;
  radius: number;
}

export const PUNTOS_DE_PARTIDA: readonly { id: string; clave: string; paleta: Omit<Borrador, 'name' | 'radius'> }[] = [
  {
    id: 'claro',
    clave: 'preferences.studio.start.light',
    paleta: {
      primary: '#6234e0',
      secondary: '#f1f0f7',
      text: '#1e1b2e',
      surface: '#ffffff',
      border: '#e2e0eb',
      background: '#f6f5fb',
    },
  },
  {
    id: 'oscuro',
    clave: 'preferences.studio.start.dark',
    paleta: {
      primary: '#a78bfa',
      secondary: '#211f2d',
      text: '#f2f1f8',
      surface: '#1a1924',
      border: '#2d2b3b',
      background: '#0d0c14',
    },
  },
  {
    id: 'tinta',
    clave: 'preferences.studio.start.ink',
    paleta: {
      primary: '#115e59',
      secondary: '#eff1f0',
      text: '#1a1f1e',
      surface: '#ffffff',
      border: '#dfe3e2',
      background: '#f6f7f6',
    },
  },
  {
    id: 'bosque',
    clave: 'preferences.studio.start.forest',
    paleta: {
      primary: '#15803d',
      secondary: '#ecf5ee',
      text: '#14261a',
      surface: '#ffffff',
      border: '#d6e5da',
      background: '#f4f8f5',
    },
  },
  {
    id: 'grafito',
    clave: 'preferences.studio.start.graphite',
    paleta: {
      primary: '#f59e0b',
      secondary: '#27272a',
      text: '#f4f4f5',
      surface: '#18181b',
      border: '#3f3f46',
      background: '#09090b',
    },
  },
  {
    id: 'terracota',
    clave: 'preferences.studio.start.terracotta',
    paleta: {
      primary: '#9a3412',
      secondary: '#f8e7dd',
      text: '#3b221a',
      surface: '#fffcf8',
      border: '#e8c9b9',
      background: '#fff4e9',
    },
  },
];
