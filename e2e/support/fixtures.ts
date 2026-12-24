import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { prepararContexto } from './contexto';
import type { ClienteApi } from './api';
import { apiUrl, archivoSemilla, type Rol } from './entorno';
import { apiComo, paginaComo } from './roles';
import { renovarSesionCompartida } from './sesion';

export interface Escritura {
  estado: number;
  metodo: string;
  ruta: string;
}

export class Vigilancia {
  readonly erroresDeConsola: string[] = [];
  readonly avisosDeConsola: string[] = [];
  readonly erroresDePagina: string[] = [];
  readonly fallosDeRed: string[] = [];
  readonly escrituras: Escritura[] = [];
  readonly lecturas: string[] = [];

  private sinSesionPermitida = false;

  permitirSinSesion(): void {
    this.sinSesionPermitida = true;
  }

  fallosInesperados(): string[] {
    if (!this.sinSesionPermitida) return this.fallosDeRed;
    return this.fallosDeRed.filter((fallo) => !/^401 GET [/]api[/]v1[/](session|events|bootstrap)/.test(fallo));
  }

  erroresDeConsolaInesperados(): string[] {
    if (!this.sinSesionPermitida) return this.erroresDeConsola;
    return this.erroresDeConsola.filter((error) => !error.includes('status of 401'));
  }

  aceptarErroresEsperados(): void {
    this.erroresDeConsola.length = 0;
    this.fallosDeRed.length = 0;
  }

  marca(): number {
    return this.escrituras.length;
  }

  marcaDeLecturas(): number {
    return this.lecturas.length;
  }

  lecturasDesde(marca: number): string[] {
    return this.lecturas.slice(marca);
  }

  escriturasDesde(marca: number): Escritura[] {
    return this.escrituras.slice(marca);
  }

  exitosasDesde(marca: number, patron?: RegExp): Escritura[] {
    return this.escriturasDesde(marca).filter(
      (escritura) =>
        escritura.estado >= 200 &&
        escritura.estado < 300 &&
        (!patron || patron.test(`${escritura.metodo} ${escritura.ruta}`)),
    );
  }
}

const rutaSinOrigen = (url: string) => url.replace(/^https?:\/\/[^/]+/, '');

function escuchar(page: Page, vigilancia: Vigilancia): void {
  page.on('console', (mensaje) => {
    const texto = mensaje.text().slice(0, 240);
    if (mensaje.type() === 'error') vigilancia.erroresDeConsola.push(texto);
    if (mensaje.type() === 'warning') vigilancia.avisosDeConsola.push(texto);
  });
  page.on('pageerror', (error) => vigilancia.erroresDePagina.push(error.message.slice(0, 240)));
  page.on('requestfailed', (peticion) => {
    const motivo = peticion.failure()?.errorText ?? '';
    if (motivo.includes('ERR_ABORTED')) return;
    vigilancia.fallosDeRed.push(`FALLO ${peticion.method()} ${rutaSinOrigen(peticion.url())} ${motivo}`);
  });
  page.on('response', (respuesta) => {
    const peticion = respuesta.request();
    if (!respuesta.url().startsWith(apiUrl)) return;
    const metodo = peticion.method();
    const ruta = rutaSinOrigen(respuesta.url());
    const esLectura = metodo === 'GET' || (metodo === 'POST' && /^[/]api[/]v1[/]movements[/]search(\?|$)/.test(ruta));
    if (esLectura) vigilancia.lecturas.push(ruta);
    if (!esLectura && metodo !== 'OPTIONS') vigilancia.escrituras.push({ estado: respuesta.status(), metodo, ruta });
    if (respuesta.status() >= 400) vigilancia.fallosDeRed.push(`${respuesta.status()} ${metodo} ${ruta}`);
  });
}

export interface Semilla {
  cuentas: { ahorros: string; corriente: string; efectivo: string; dolares: string };
  tarjeta: string;
  catalogos: Record<string, string>;
}

export interface Fixtures {
  vigilancia: Vigilancia;
  semilla: Semilla;
  paginaComo: (rol: Rol) => Promise<Page>;
  apiComo: (rol: Rol) => Promise<ClienteApi>;
}

export const test = base.extend<Fixtures>({
  storageState: async ({ storageState }, use) => {
    if (typeof storageState === 'string') await renovarSesionCompartida(storageState);
    await use(storageState);
  },
  context: async ({ context }, use) => {
    await prepararContexto(context);
    await use(context);
  },
  vigilancia: [
    async ({ page }, use) => {
      const vigilancia = new Vigilancia();
      escuchar(page, vigilancia);
      await use(vigilancia);
      expect(vigilancia.erroresDePagina, 'errores JS no capturados').toEqual([]);
      expect(vigilancia.fallosInesperados(), 'peticiones fallidas').toEqual([]);
      expect(vigilancia.erroresDeConsolaInesperados(), 'errores de consola').toEqual([]);
      for (const aviso of new Set(vigilancia.avisosDeConsola))
        base.info().annotations.push({ type: 'aviso-de-consola', description: aviso });
    },
    { auto: true },
  ],
  paginaComo: async ({ browser, serviceWorkers }, use) => {
    const abiertas: (() => Promise<void>)[] = [];
    await use(async (rol) => {
      const { page, cerrar } = await paginaComo(browser, rol, serviceWorkers);
      abiertas.push(cerrar);
      return page;
    });
    for (const cerrar of abiertas) await cerrar();
  },
  apiComo: async ({}, use) => {
    await use(apiComo);
  },
  semilla: async ({}, use) => {
    await use(JSON.parse(readFileSync(archivoSemilla, 'utf8')));
  },
});

export { expect };
export type { Locator, Page };
