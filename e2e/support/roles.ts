import { expect, type Browser, type Page } from '@playwright/test';
import { ClienteApi } from './api';
import { prepararContexto } from './contexto';
import { credencialesDeRol, estadoDeRol, webUrl, type Rol } from './entorno';
import { renovarSesionCompartida } from './sesion';

export const nombreDelRolLimitado = 'E2E limitado';
export const permisosPorDefectoDelLimitado = ['dashboard.ver', 'movimientos.ver'];

const sesiones = new Map<Rol, ClienteApi>();

export async function iniciarApiComo(rol: Rol): Promise<ClienteApi> {
  const { usuario, clave } = credencialesDeRol(rol);
  const api = new ClienteApi();
  await api.iniciarSesion(usuario, clave);
  return api;
}

export async function apiComo(rol: Rol): Promise<ClienteApi> {
  const existente = sesiones.get(rol);
  if (existente) return existente;
  const api = await iniciarApiComo(rol);
  sesiones.set(rol, api);
  return api;
}

export function olvidarSesion(rol: Rol): void {
  sesiones.delete(rol);
}

export async function comprobarProhibido(
  api: ClienteApi,
  metodo: string,
  ruta: string,
  cuerpo?: unknown,
  code?: string,
): Promise<any> {
  const { estado, datos } = await api.llamar(metodo, ruta, cuerpo);
  expect(estado, `${metodo} ${ruta} debía responder 403: ${JSON.stringify(datos)?.slice(0, 200)}`).toBe(403);
  if (code) expect(datos?.code).toBe(code);
  else expect(typeof datos?.code).toBe('string');
  return datos;
}

export async function esperarEstado<T>(
  api: ClienteApi,
  predicado: (api: ClienteApi) => Promise<T | false | null | undefined>,
  mensaje = 'estado esperado en la API',
): Promise<T> {
  let resultado: T | undefined;
  await expect
    .poll(
      async () => {
        const valor = await predicado(api);
        if (valor === false || valor === null || valor === undefined) return false;
        resultado = valor;
        return true;
      },
      { message: mensaje, timeout: 10_000 },
    )
    .toBe(true);
  return resultado as T;
}

export async function contextoComo(browser: Browser, rol: Rol, serviceWorkers: 'allow' | 'block' = 'allow') {
  await renovarSesionCompartida(estadoDeRol(rol));
  const contexto = await browser.newContext({
    storageState: estadoDeRol(rol),
    baseURL: webUrl,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    serviceWorkers,
  });
  await prepararContexto(contexto);
  return contexto;
}

export async function paginaComo(
  browser: Browser,
  rol: Rol,
  serviceWorkers: 'allow' | 'block' = 'allow',
): Promise<{ page: Page; cerrar: () => Promise<void> }> {
  const contexto = await contextoComo(browser, rol, serviceWorkers);
  const page = await contexto.newPage();
  return { page, cerrar: () => contexto.close() };
}

export async function configurarLimitado(
  superadmin: ClienteApi,
  permisos: readonly string[] = permisosPorDefectoDelLimitado,
): Promise<void> {
  const sesion = await superadmin.exigir('GET', '/api/v1/session');
  const organizacion: string = sesion.organization.id;
  const lista = await superadmin.exigir('GET', `/api/v1/superadmin/roles?organizationId=${organizacion}&size=100`);
  const existente = lista.items.find((rol: any) => rol.name === nombreDelRolLimitado);
  const cuerpo = {
    name: nombreDelRolLimitado,
    description: 'Rol de pruebas con permisos a medida',
    capabilities: [],
    permissions: [...permisos],
  };
  const rol = existente
    ? await superadmin.exigir('PUT', `/api/v1/superadmin/roles/${existente.id}`, cuerpo)
    : await superadmin.exigir('POST', '/api/v1/superadmin/roles', { organizationId: organizacion, ...cuerpo });
  const usuario = await usuarioPorCorreo(superadmin, credencialesDeRol('limitado').usuario);
  await superadmin.exigir('PUT', `/api/v1/superadmin/users/${usuario.id}/roles`, {
    organizationId: organizacion,
    roleIds: [rol.id],
  });
}

export async function limitadoSin(superadmin: ClienteApi, ...excluidos: string[]): Promise<void> {
  const sesion = await superadmin.exigir('GET', '/api/v1/session');
  const catalogo = await superadmin.exigir('GET', '/api/v1/superadmin/permissions');
  const delCatalogo = new Set<string>(catalogo.map((permiso: { code: string }) => permiso.code));
  const conservados = sesion.permissions.filter(
    (permiso: string) =>
      delCatalogo.has(permiso) && !permiso.startsWith('administracion.') && !excluidos.includes(permiso),
  );
  await configurarLimitado(superadmin, conservados);
}

export async function usuarioPorCorreo(superadmin: ClienteApi, usuario: string): Promise<any> {
  const correo = `${usuario}@finanzas.test`;
  const lista = await superadmin.exigir(
    'GET',
    `/api/v1/superadmin/users?search=${encodeURIComponent(correo)}&size=100`,
  );
  const hallado = lista.items.find((u: any) => u.email === correo);
  if (!hallado) throw new Error(`No existe el usuario ${correo} en la organización de la corrida.`);
  return hallado;
}

export async function asignarRolDeSistema(
  superadmin: ClienteApi,
  usuario: string,
  nombreDelRol: string,
): Promise<void> {
  const sesion = await superadmin.exigir('GET', '/api/v1/session');
  const organizacion: string = sesion.organization.id;
  const lista = await superadmin.exigir('GET', `/api/v1/superadmin/roles?organizationId=${organizacion}&size=100`);
  const rol = lista.items.find((r: any) => r.name === nombreDelRol && r.organizationId === organizacion);
  if (!rol) throw new Error(`La organización no tiene el rol ${nombreDelRol}.`);
  const miembro = await usuarioPorCorreo(superadmin, usuario);
  await superadmin.exigir('PUT', `/api/v1/superadmin/users/${miembro.id}/roles`, {
    organizationId: organizacion,
    roleIds: [rol.id],
  });
}
