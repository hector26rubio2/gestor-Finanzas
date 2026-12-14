export const SECCIONES = [
  'appearance',
  'studio',
  'organization',
  'categories',
  'budgets',
  'data',
  'privacy',
  'tutorial',
] as const;
export type Seccion = (typeof SECCIONES)[number];

export const SECCIONES_DE_FINANZAS: readonly Seccion[] = ['organization', 'categories', 'budgets'];
export const SECCIONES_DE_DATOS_Y_AYUDA: readonly Seccion[] = ['data', 'privacy', 'tutorial'];

export const SUBTITULOS_DE_SECCION: Readonly<Partial<Record<Seccion, string>>> = {
  studio: 'preferences.studio.description',
  categories: 'preferences.categories.description',
  data: 'preferences.localData.description',
  tutorial: 'tutorial.settings.descriptionCenter',
};
