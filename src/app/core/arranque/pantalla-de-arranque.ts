export const CLAVE_DE_ARRANQUE = 'finanzas.arranque';
const DURACION_DE_SALIDA_MS = 240;

export interface ColoresDeArranque {
  readonly bg: string;
  readonly text: string;
  readonly muted: string;
  readonly accent: string;
  readonly line: string;
}

export interface PreferenciaDeArranque {
  readonly theme?: string;
  readonly locale?: string;
  readonly colores?: ColoresDeArranque;
  readonly esquema?: 'light' | 'dark';
}

function leer(): PreferenciaDeArranque {
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(CLAVE_DE_ARRANQUE) ?? '{}');
    return guardado && typeof guardado === 'object' ? (guardado as PreferenciaDeArranque) : {};
  } catch {
    return {};
  }
}

export function guardarPreferenciaDeArranque(parcial: PreferenciaDeArranque): void {
  try {
    localStorage.setItem(CLAVE_DE_ARRANQUE, JSON.stringify({ ...leer(), ...parcial }));
  } catch {
    return;
  }
}

export function recordarColoresDeArranque(documento: Document = document): void {
  const estilo = getComputedStyle(documento.documentElement);
  const variable = (nombre: string) => estilo.getPropertyValue(nombre).trim();
  const colores: ColoresDeArranque = {
    bg: variable('--bg'),
    text: variable('--text'),
    muted: variable('--muted'),
    accent: variable('--accent'),
    line: variable('--line'),
  };
  if (!colores.bg || !colores.accent) return;
  const esquema = (estilo.getPropertyValue('color-scheme') || estilo.colorScheme || '').includes('dark')
    ? 'dark'
    : 'light';
  guardarPreferenciaDeArranque({ colores, esquema });
}

const PROPIEDADES_FIJADAS_EN_ARRANQUE = [
  '--arr-bg',
  '--arr-text',
  '--arr-muted',
  '--arr-accent',
  '--arr-line',
  'color-scheme',
];

function soltarColoresDeArranque(documento: Document): void {
  const estilo = documento.documentElement.style;
  for (const propiedad of PROPIEDADES_FIJADAS_EN_ARRANQUE) estilo.removeProperty(propiedad);
}

export function retirarPantallaDeArranque(documento: Document = document): void {
  soltarColoresDeArranque(documento);
  const pantalla = documento.getElementById('arranque');
  if (!pantalla || pantalla.dataset['saliendo'] === 'true') return;
  pantalla.dataset['saliendo'] = 'true';
  pantalla.setAttribute('aria-hidden', 'true');
  setTimeout(() => pantalla.remove(), DURACION_DE_SALIDA_MS);
}
