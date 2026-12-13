import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { navigation } from '@core/state/navigation';

const RAIZ = 'src/app';
const RUTAS_VALIDAS = new Set(['', 'login', 'sin-acceso', ...navigation.map((entrada) => entrada.path)]);
const PATRONES = [
  /routerLink="(\/[^"{}]*)"/g,
  /\[routerLink\]="'(\/[^']*)'"/g,
  /navigate(?:ByUrl)?\(\s*\[?\s*'(\/[^']*)'/g,
];

function archivosDeVista(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) return nombre === 'helm' ? [] : archivosDeVista(ruta);
    return /\.(ts|html)$/.test(nombre) && !nombre.endsWith('.spec.ts') ? [ruta] : [];
  });
}

function destinosDeclarados(): { archivo: string; destino: string }[] {
  return archivosDeVista(RAIZ).flatMap((archivo) => {
    const texto = readFileSync(archivo, 'utf8');
    return PATRONES.flatMap((patron) =>
      [...texto.matchAll(patron)].map(([, destino]) => ({ archivo: archivo.replaceAll('\\', '/'), destino })),
    );
  });
}

describe('enlaces declarados a rutas', () => {
  it('cada destino literal apunta a una ruta que existe', { timeout: 60000 }, () => {
    const rotos = destinosDeclarados().filter(({ destino }) => {
      const primero = destino.split(/[?#]/)[0].split('/')[1] ?? '';
      return !RUTAS_VALIDAS.has(primero);
    });
    expect(rotos).toEqual([]);
  });

  it('encuentra enlaces para auditar', () => {
    expect(destinosDeclarados().length).toBeGreaterThan(20);
  });
});
