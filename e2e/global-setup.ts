import { mkdirSync, writeFileSync } from 'node:fs';
import { ClienteApi } from './support/api';
import {
  archivoSemilla,
  credencialesDeRol,
  credencialesPropietario,
  directorioEstado,
  estadoDeRol,
  estadoPropietario,
  hayCredencialesDeRol,
  type Rol,
} from './support/entorno';
import { asignarRolDeSistema, configurarLimitado } from './support/roles';
import { sembrarBase } from './support/semilla';
import { guardarSesion } from './support/sesion';

async function asignarRolPropietario(api: ClienteApi): Promise<void> {
  const sesion = await api.exigir('GET', '/api/v1/session');
  if (sesion.permissions.includes('movimientos.crear')) return;
  const organizacion = sesion.organization.id;
  const roles = await api.exigir('GET', `/api/v1/superadmin/roles?organizationId=${organizacion}&size=100`);
  const propietario = roles.items.find((rol: any) => rol.name === 'Propietario' && rol.organizationId === organizacion);
  if (!propietario) throw new Error('La organización de la cuenta de prueba no tiene el rol Propietario.');
  await api.exigir('PUT', `/api/v1/superadmin/users/${sesion.user.id}/roles`, {
    organizationId: organizacion,
    roleIds: [propietario.id],
  });
}

async function restablecerIdioma(api: ClienteApi): Promise<void> {
  const preferencias = await api.exigir('GET', '/api/v1/preferences');
  if (preferencias.language === 'es-CO') return;
  await api.exigir('PUT', '/api/v1/preferences', { ...preferencias, language: 'es-CO' });
}

async function sesionDelRol(rol: Rol): Promise<void> {
  const { usuario, clave } = credencialesDeRol(rol);
  const api = new ClienteApi();
  await api.iniciarSesion(usuario, clave);
  guardarSesion(estadoDeRol(rol), api);
}

async function sembrarUsuariosPorRol(superadmin: ClienteApi): Promise<void> {
  const rolesSecundarios = (['beta', 'colaborador', 'propietario', 'limitado'] as const).filter(hayCredencialesDeRol);
  for (const rol of rolesSecundarios) await sesionDelRol(rol);
  if (rolesSecundarios.includes('colaborador'))
    await asignarRolDeSistema(superadmin, credencialesDeRol('colaborador').usuario, 'Colaborador');
  if (rolesSecundarios.includes('propietario'))
    await asignarRolDeSistema(superadmin, credencialesDeRol('propietario').usuario, 'Propietario');
  if (rolesSecundarios.includes('limitado')) await configurarLimitado(superadmin);
}

export default async function globalSetup(): Promise<void> {
  mkdirSync(directorioEstado, { recursive: true });
  const credenciales = credencialesPropietario();
  const api = new ClienteApi();
  await api.iniciarSesion(credenciales.usuario, credenciales.clave);
  await asignarRolPropietario(api);
  await restablecerIdioma(api);
  // La conciliación aporta su propio saldo de apertura y todos los movimientos.
  if (!/^finanzas_e2e_concil_\d+$/.test(process.env.E2E_DB_NAME ?? '')) {
    const ids = await sembrarBase(api);
    writeFileSync(archivoSemilla, JSON.stringify(ids));
  }
  guardarSesion(estadoPropietario, api);
  await sembrarUsuariosPorRol(api);
}
