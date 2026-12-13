import { expect, test } from '../support/fixtures';
import { hayCredencialesDeRol, identificadorDeCorrida, roles } from '../support/entorno';
import { comprobarProhibido, configurarLimitado, esperarEstado, limitadoSin, apiComo } from '../support/roles';
import { iniciarApi } from '../support/tablero';
import { abrirPaleta, dialogo, elegirPendientes, guardarDialogo, ir } from '../support/ui';

const corrida = identificadorDeCorrida;

test.describe.configure({ mode: 'serial' });

test.skip(
  !roles.every(hayCredencialesDeRol),
  'Define E2E_VIEWER_*, E2E_COLABORADOR_*, E2E_DUENO_* y E2E_LIMITADO_* (usuario y clave) para probar los roles; e2e:local y el flujo de CI las generan.',
);

test.describe('Base común: usuarios por rol', () => {
  test('ROL-01 cada rol entra con los permisos de su nivel', async () => {
    const permisosDe = async (rol: Parameters<typeof apiComo>[0]) =>
      (await (await apiComo(rol)).exigir('GET', '/api/v1/session')).permissions as string[];
    const beta = await permisosDe('beta');
    const colaborador = await permisosDe('colaborador');
    const propietario = await permisosDe('propietario');
    const superadmin = await permisosDe('superadmin');
    expect(beta).toContain('dashboard.ver');
    expect(beta).not.toContain('movimientos.crear');
    expect(colaborador).toContain('movimientos.crear');
    expect(colaborador).not.toContain('organizacion.miembros.crear');
    expect(propietario).toContain('organizacion.miembros.crear');
    expect(propietario).not.toContain('administracion.ver');
    expect(superadmin).toContain('administracion.ver');
  });

  test('ROL-02 paginaComo abre la app con la sesión de cada rol', async ({ paginaComo }) => {
    const beta = await paginaComo('beta');
    await ir(beta, 'movements');
    await expect(beta.getByRole('button', { name: /Nuevo movimiento/ })).toHaveCount(0);
    const colaborador = await paginaComo('colaborador');
    await ir(colaborador, 'movements');
    await expect(colaborador.getByRole('button', { name: /Nuevo movimiento/ })).toBeVisible();
  });

  test('ROL-03 el usuario limitado sigue la lista de permisos que se le pida', async () => {
    const dueno = await iniciarApi();
    await configurarLimitado(dueno, ['dashboard.ver']);
    const limitado = await apiComo('limitado');
    const permisos = (await limitado.exigir('GET', '/api/v1/session')).permissions as string[];
    expect(permisos).toContain('dashboard.ver');
    expect(permisos).not.toContain('movimientos.ver');
    await comprobarProhibido(limitado, 'POST', '/api/v1/movements/search', { page: { page: 1, size: 5 }, filter: {} });

    await limitadoSin(dueno, 'cuentas.categorias.crear');
    const sinCategorias = await apiComo('limitado');
    await comprobarProhibido(sinCategorias, 'POST', '/api/v1/categories', {
      name: `E2E bloqueada ${corrida}`,
      type: 2,
      color: '#7c3aed',
      icon: 'cart',
    });
  });
});

test.describe('Plantilla de caso: crear una categoría', () => {
  const nombre = `E2E Plantilla ${corrida}`;

  test('feliz: se crea por la UI y queda en la API', async ({ page, vigilancia }) => {
    await ir(page, 'movements');
    await abrirPaleta(page, 'Nueva categoría');
    const formulario = dialogo(page);
    await formulario
      .getByLabel(/Nombre/)
      .first()
      .fill(nombre);
    await elegirPendientes(formulario);
    await guardarDialogo(page, vigilancia, /POST .*categories/);
    const api = await apiComo('superadmin');
    const creada = await esperarEstado(api, async (cliente) =>
      (await cliente.exigir('GET', '/api/v1/categories')).find((c: { name: string }) => c.name === nombre),
    );
    expect(creada.type).toBeDefined();
  });

  test('sin permiso: el lector recibe 403 con su code', async () => {
    const beta = await apiComo('beta');
    await comprobarProhibido(beta, 'POST', '/api/v1/categories', {
      name: `${nombre} beta`,
      type: 2,
      color: '#7c3aed',
      icon: 'cart',
    });
    const superadmin = await apiComo('superadmin');
    const categorias = await superadmin.exigir('GET', '/api/v1/categories');
    expect(categorias.map((c: { name: string }) => c.name)).not.toContain(`${nombre} beta`);
  });

  test('inválido: sin nombre la API rechaza con 400', async () => {
    const superadmin = await apiComo('superadmin');
    const { estado, datos } = await superadmin.llamar('POST', '/api/v1/categories', {
      name: '',
      type: 2,
      color: '#7c3aed',
      icon: 'cart',
    });
    expect(estado).toBe(400);
    expect(typeof datos.code).toBe('string');
  });

  test('independencia: la categoría de un miembro no aparece en el catálogo de otro', async () => {
    const superadmin = await apiComo('superadmin');
    const colaborador = await apiComo('colaborador');
    const otra = await superadmin.exigir('POST', '/api/v1/categories', {
      name: `${nombre} privada`,
      type: 1,
      color: '#16a34a',
      icon: 'wallet',
    });
    const propias = await esperarEstado(superadmin, async (cliente) => {
      const lista = await cliente.exigir('GET', '/api/v1/categories');
      return lista.some((c: { id: string }) => c.id === otra.id) ? lista : false;
    });
    expect(propias.map((c: { name: string }) => c.name)).toContain(`${nombre} privada`);
    const ajenas = await colaborador.exigir('GET', '/api/v1/categories');
    expect(ajenas.map((c: { id: string }) => c.id)).not.toContain(otra.id);
  });
});
