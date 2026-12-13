import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { derivarCarril } from '../../scripts/e2e-carril.mjs';

export const carril = derivarCarril(process.env);
export const apiUrl = carril.apiUrl;
export const webUrl = carril.webUrl;

export const directorioEstado = join(__dirname, '..', carril.estado);
export const estadoPropietario = join(directorioEstado, 'propietario.json');
export const estadoLector = join(directorioEstado, 'lector.json');
export const archivoSemilla = join(directorioEstado, 'semilla.json');

export interface Credenciales {
  usuario: string;
  clave: string;
}

function credenciales(prefijo: string): Credenciales | null {
  const usuario = process.env[`${prefijo}_USER`];
  const clave = process.env[`${prefijo}_PASSWORD`];
  return usuario && clave ? { usuario, clave } : null;
}

export type Rol = 'beta' | 'colaborador' | 'propietario' | 'superadmin' | 'limitado';

export const roles: readonly Rol[] = ['beta', 'colaborador', 'propietario', 'superadmin', 'limitado'];

const prefijoDeCredenciales: Record<Rol, string> = {
  beta: 'E2E_VIEWER',
  colaborador: 'E2E_COLABORADOR',
  propietario: 'E2E_DUENO',
  superadmin: 'E2E',
  limitado: 'E2E_LIMITADO',
};

const archivoDeEstado: Record<Rol, string> = {
  beta: 'lector.json',
  colaborador: 'colaborador.json',
  propietario: 'dueno.json',
  superadmin: 'propietario.json',
  limitado: 'limitado.json',
};

export const estadoDeRol = (rol: Rol): string => join(directorioEstado, archivoDeEstado[rol]);

export const hayCredencialesDeRol = (rol: Rol): boolean => credenciales(prefijoDeCredenciales[rol]) !== null;

export function credencialesDeRol(rol: Rol): Credenciales {
  const encontradas = credenciales(prefijoDeCredenciales[rol]);
  if (!encontradas)
    throw new Error(
      `Faltan ${prefijoDeCredenciales[rol]}_USER y ${prefijoDeCredenciales[rol]}_PASSWORD: cuenta de prueba del rol ${rol}.`,
    );
  return encontradas;
}

export function credencialesPropietario(): Credenciales {
  const encontradas = credenciales('E2E');
  if (!encontradas)
    throw new Error('Faltan E2E_USER y E2E_PASSWORD: cuenta de prueba con login por contraseña del API local.');
  return encontradas;
}

export const credencialesLector = (): Credenciales | null => credenciales('E2E_VIEWER');

export const credencialesCierre = (): Credenciales | null => credenciales('E2E_CIERRE');

export const hayEstadoLector = (): boolean => existsSync(estadoLector);

export const identificadorDeCorrida = (process.env.E2E_RUN_ID ?? Date.now().toString(36)).toLowerCase();
