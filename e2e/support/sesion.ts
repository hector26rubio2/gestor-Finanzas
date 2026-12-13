import { statSync, writeFileSync } from 'node:fs';
import { ClienteApi } from './api';
import { credencialesDeRol, hayCredencialesDeRol, roles, estadoDeRol } from './entorno';

const EDAD_MAXIMA_MS = 10 * 60_000;

const cuentasCompartidas = new Map(
  roles.map((rol) => [estadoDeRol(rol), () => (hayCredencialesDeRol(rol) ? credencialesDeRol(rol) : null)] as const),
);

export function guardarSesion(archivo: string, api: ClienteApi): void {
  writeFileSync(archivo, JSON.stringify(api.estadoDeAlmacenamiento()));
}

export async function renovarSesionCompartida(archivo: string): Promise<void> {
  const credenciales = cuentasCompartidas.get(archivo)?.();
  if (!credenciales || Date.now() - statSync(archivo).mtimeMs < EDAD_MAXIMA_MS) return;
  const api = new ClienteApi();
  await api.iniciarSesion(credenciales.usuario, credenciales.clave);
  guardarSesion(archivo, api);
}
