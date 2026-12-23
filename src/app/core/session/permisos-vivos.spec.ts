import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { P } from '../modelo/permissions';

const SIN_PANTALLA_TODAVIA: Readonly<Record<string, string>> = {
  'administracion.plataforma.acceder':
    'Se conserva para leer roles heredados; no concede navegación ni acceso de plataforma.',
  'sesion.ver': 'La sesión misma. No hay control que ocultar.',
  'organizacion.auditoria.listar': 'La auditoría por organización no tiene pantalla propia.',
  'organizacion.banderas.listar':
    'Los valores efectivos se cargan para toda sesión; este permiso solo conserva compatibilidad del contrato.',
  'organizacion.banderas.editar': 'Igual que la anterior.',
  'dashboard.widget.editar': 'Concesión paraguas: la pantalla mira las cuatro acciones concretas.',
  'movimientos.clases.listar': 'El servidor filtra esta parte del arranque; el cliente ya no la comprueba.',
  'cuentas.historial.ver': 'El historial de cambios vive en la auditoría de Administración.',
};

function aplanar(nodo: unknown, prefijo = 'P'): [string, string][] {
  if (typeof nodo === 'string') return [[prefijo, nodo]];
  return Object.entries(nodo as Record<string, unknown>).flatMap(([clave, valor]) =>
    aplanar(valor, `${prefijo}.${clave}`),
  );
}

function fuentesDe(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((entrada) => {
    const ruta = join(carpeta, entrada);
    if (statSync(ruta).isDirectory()) return fuentesDe(ruta);
    if (!/\.(ts|html)$/.test(entrada) || entrada.endsWith('.spec.ts')) return [];
    if (entrada === 'permissions.ts' || entrada === 'view-model.ts') return [];
    return [readFileSync(ruta, 'utf8')];
  });
}

// Un alias de módulo (`const admin = P.administracion`) no concede ni comprueba
// ninguna hoja por sí mismo. Solo cuentan las referencias concretas del mismo archivo.
function referenciasEn(fuente: string): string[] {
  const referencias: string[] = fuente.match(/\bP\.[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*/g) ?? [];
  const alias = fuente.matchAll(/\bconst\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(P(?:\.[A-Za-z_][A-Za-z0-9_]*)+)\s*;/g);
  for (const [, nombre, ruta] of alias) {
    const usos = fuente.matchAll(new RegExp(`\\b${nombre}((?:\\.[A-Za-z_][A-Za-z0-9_]*)+)`, 'g'));
    for (const [, sufijo] of usos) referencias.push(ruta + sufijo);
  }
  return referencias;
}

describe('cada permiso sirve para algo', () => {
  const declarados = aplanar(P);
  const comprobados = new Set(fuentesDe(join(process.cwd(), 'src', 'app')).flatMap(referenciasEn));

  it('resuelve alias del mapa sin atribuir usos a hojas no consultadas ni a otros archivos', () => {
    const ruta = 'P.administracion.roles.delegar.banderas';
    const fuente = 'const admin = P.administracion; if (allows(admin.roles.delegar.banderas)) consultar();';
    expect(referenciasEn(fuente)).toContain(ruta);
    expect(referenciasEn(fuente)).not.toContain('P.administracion.roles.delegar.auditoria');
    expect(referenciasEn('allows(admin.roles.delegar.banderas);')).not.toContain(ruta);
  });

  it('el catálogo del cliente tiene los 140 códigos', () => {
    expect(declarados).toHaveLength(140);
    const codigos = new Set(declarados.map(([, codigo]) => codigo));
    expect(codigos.size).toBe(140);
    expect(codigos.has(P.administracion.auditoria.eliminar)).toBe(true);
    expect(codigos.has(P.administracion.errores.eliminar)).toBe(true);
  });

  it('ninguno se puede marcar sin que nada lo mire', () => {
    const muertos = declarados
      .filter(([ruta]) => !comprobados.has(ruta))
      .map(([, codigo]) => codigo)
      .filter((codigo) => !(codigo in SIN_PANTALLA_TODAVIA))
      .sort();

    expect(muertos, `estos permisos no los comprueba nadie: ${muertos.join(', ')}`).toEqual([]);
  });

  it('la lista de excepciones no guarda permisos que ya tienen pantalla', () => {
    const sobran = declarados
      .filter(([ruta, codigo]) => codigo in SIN_PANTALLA_TODAVIA && comprobados.has(ruta))
      .map(([, codigo]) => codigo)
      .sort();

    expect(sobran, `ya tienen pantalla y siguen en la lista: ${sobran.join(', ')}`).toEqual([]);
  });
});
