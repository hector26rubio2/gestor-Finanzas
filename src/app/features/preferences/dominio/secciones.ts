export const SECCIONES = ['appearance', 'studio', 'organization', 'categories', 'data', 'privacy', 'tutorial'] as const;
export type Seccion = (typeof SECCIONES)[number];

export const GRUPOS_DE_SECCIONES: readonly { clave: string; secciones: readonly Seccion[] }[] = [
  { clave: 'personalization', secciones: ['appearance', 'studio'] },
  { clave: 'account', secciones: ['organization'] },
  { clave: 'finance', secciones: ['categories'] },
  { clave: 'dataHelp', secciones: ['data', 'privacy', 'tutorial'] },
];

export const SUBTITULOS_DE_SECCION: Readonly<Partial<Record<Seccion, string>>> = {
  studio: 'preferences.studio.description',
  categories: 'preferences.categories.description',
  data: 'preferences.localData.description',
  tutorial: 'tutorial.settings.descriptionCenter',
};
