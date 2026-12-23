import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { EntregaDeExtracto } from '@features/importacion/entrega-de-extracto';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES, type Movement } from '@core/state';
import { MovementsBookService } from '@shared/movements';
import { datosDe } from '@testing/datos-de-prueba';
import { interpretarExtracto } from '../dominio/extracto-parse';
import {
  clavesDelLibro,
  cuerpoDeMovimientoImportado,
  filasConOcurrencia,
  ImportarMovimientosComponent,
} from './importar-movimientos';

const cuentaCorriente = {
  id: 'cta-1',
  name: 'Nómina',
  type: 'checking' as const,
  currency: 'COP',
  openingBalance: 0,
};
const tarjeta = {
  id: 'tar-1',
  name: 'Visa Oro',
  type: 'credit' as const,
  currency: 'COP',
  openingBalance: 0,
};

describe('el cuerpo del movimiento importado', () => {
  const extracto = interpretarExtracto(
    'Fecha;Descripción;Importe\r\n2026-10-01;Mercado;-50.000\r\n2026-10-05;Nómina;3.500.000',
  );

  it('un cargo en cuenta corriente usa la clase gasto con salida', () => {
    const cuerpo = cuerpoDeMovimientoImportado(extracto.filas[0], cuentaCorriente, 0);
    expect(cuerpo).toEqual({
      date: '2026-10-01',
      kind: 2,
      effect: 2,
      flow: 2,
      amount: { amount: '50000', currency: 'COP' },
      links: { account: 'cta-1' },
      description: 'Mercado',
      idempotencyKey: cuerpo.idempotencyKey,
    });
    expect(cuerpo.idempotencyKey).toMatch(/^importar:/);
  });

  it('un cargo en tarjeta usa la clase compra de tarjeta y enlaza la tarjeta', () => {
    const cuerpo = cuerpoDeMovimientoImportado(extracto.filas[0], tarjeta, 1);
    expect(cuerpo.kind).toBe(20);
    expect(cuerpo.links).toEqual({ card: 'tar-1' });
  });

  it('un abono de tarjeta nunca se contabiliza como ingreso', () => {
    expect(() => cuerpoDeMovimientoImportado(extracto.filas[1], tarjeta, 1)).toThrow();
  });

  it('el mismo cargo en otra cuenta no es un duplicado', () => {
    const movimiento = {
      id: 'm',
      accountId: tarjeta.id,
      date: '2026-10-01',
      amount: -50000,
      category: 'Casa',
      description: 'Mercado',
      kind: 'expense' as const,
      status: 'confirmed' as const,
    };
    expect(clavesDelLibro([movimiento], cuentaCorriente.id).size).toBe(0);
    expect(clavesDelLibro([movimiento], tarjeta.id).size).toBe(1);
  });

  it('un ingreso en cuenta corriente usa la clase ingreso con entrada', () => {
    const cuerpo = cuerpoDeMovimientoImportado(extracto.filas[1], cuentaCorriente, 2);
    expect(cuerpo.kind).toBe(1);
    expect(cuerpo.effect).toBe(1);
    expect(cuerpo.flow).toBe(1);
    expect(cuerpo.amount).toEqual({ amount: '3500000', currency: 'COP' });
  });

  it('dos cargos iguales no se descartan cuando solo existe uno en el libro', () => {
    const fila = extracto.filas[0];
    const filas = [fila, { ...fila, id: 'otra' }];
    const claves = new Map([['2026-10-01|-50000|mercado', 1]]);
    const clasificacion = filasConOcurrencia(filas, claves, false, null);
    expect(clasificacion.map(({ duplicada }) => duplicada)).toEqual([true, false]);
    expect(clasificacion.map(({ ocurrencia }) => ocurrencia)).toEqual([0, 1]);
    expect(filasConOcurrencia(filas, claves, false, [fila.id])).toMatchObject([{ ocurrencia: 0, duplicada: false }]);
    expect(filasConOcurrencia(filas, claves, false, ['otra'])).toMatchObject([{ ocurrencia: 1, duplicada: false }]);
  });

  it('la llave de idempotencia depende de la fila: reimportar el mismo archivo no duplica', () => {
    const primera = cuerpoDeMovimientoImportado(extracto.filas[0], cuentaCorriente, 0);
    const segunda = cuerpoDeMovimientoImportado(extracto.filas[0], cuentaCorriente, 0);
    expect(segunda.idempotencyKey).toBe(primera.idempotencyKey);
  });
});

describe('importar contra el libro completo', () => {
  const CSV = 'Fecha;Descripción;Importe\r\n2026-10-01;Mercado;-50.000\r\n2026-10-05;Nómina;3.500.000';
  const movements = vi.fn();
  const createMovement = vi.fn();
  let permisos = signal<readonly string[]>([]);

  const delServidor = (id: string, description: string) => ({
    id,
    date: '2026-10-01',
    kind: 2,
    effect: 2,
    flow: 2,
    status: 2,
    description,
    amount: { base: { amount: '50000', currency: 'COP' }, original: { amount: '50000', currency: 'COP' }, rate: '1' },
    links: { account: 'cta-1' },
    linkNames: {},
  });
  const pagina = (items: unknown[], hasNext = false) => ({
    items,
    total: null,
    hasNext,
    nextCursor: hasNext ? 'siguiente' : null,
  });

  async function asentar() {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function montar(enPantalla: Movement[] = []) {
    const fixture = TestBed.createComponent(ImportarMovimientosComponent);
    datosDe({
      accounts: [cuentaCorriente, { ...cuentaCorriente, id: 'cta-2', name: 'Otra' }],
      movements: enPantalla,
    }).aplicarEn(TestBed.inject(AppStore));
    const componente = fixture.componentInstance;
    const input = { files: [new File([CSV], 'extracto.csv')], value: '' };
    componente.elegirArchivo({ target: input } as unknown as Event);
    await vi.waitFor(() => expect(componente.extracto()).not.toBeNull());
    await asentar();
    fixture.detectChanges();
    await asentar();
    fixture.detectChanges();
    const raiz = document.body;
    const enviar = () => raiz.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const marcas = () => componente.filasDeLaTabla().map((fila) => fila.duplicada);
    return { componente, fixture, raiz, enviar, marcas };
  }

  beforeEach(() => {
    movements.mockReset();
    createMovement.mockReset().mockReturnValue(of({}));
    permisos = signal<readonly string[]>([P.movimientos.ver, P.movimientos.crear]);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { movements, createMovement } },
        { provide: CAPABILITIES, useValue: { allows: (permiso: string) => permisos().includes(permiso) } },
        { provide: MovementsBookService, useValue: { loadMovementPage: vi.fn() } },
      ],
    });
  });

  it('detecta un duplicado que solo está en la segunda página del servidor', async () => {
    movements
      .mockReturnValueOnce(of(pagina([delServidor('x', 'Otro')], true)))
      .mockReturnValueOnce(of(pagina([delServidor('y', 'Mercado')])));

    const { marcas, componente } = await montar();

    expect(marcas()).toEqual(['Ya existe', '—']);
    expect(componente.filasNuevas()).toHaveLength(1);
    expect(movements.mock.calls[0][0]).toMatchObject({
      filter: { accounts: ['cta-1'], range: { start: '2026-10-01', end: '2026-10-05' } },
    });
  });

  it('no marca duplicado lo que está en la página visible pero no en el servidor', async () => {
    movements.mockReturnValue(of(pagina([])));
    const visible: Movement = {
      id: 'v',
      date: '2026-10-01',
      description: 'Mercado',
      accountId: 'cta-1',
      category: 'Casa',
      kind: 'expense',
      amount: -50000,
      status: 'confirmed',
    };

    const { marcas } = await montar([visible]);

    expect(marcas()).toEqual(['—', '—']);
  });

  it.each([
    ['falla', () => throwError(() => new Error('caída'))],
    ['queda incompleta', () => of(pagina([], true))],
  ])('si la lectura %s no importa y ofrece reintentar', async (_caso, respuesta) => {
    movements.mockImplementation(respuesta);

    const { componente, raiz, enviar, marcas } = await montar();
    componente.confirmar();

    expect(createMovement).not.toHaveBeenCalled();
    expect(enviar().disabled).toBe(true);
    expect(marcas()).toEqual(['Sin verificar', 'Sin verificar']);
    expect(raiz.querySelector('[role="alert"]')?.textContent).toContain('No se pudo revisar todo el libro');
    expect(raiz.textContent).not.toContain('filas por crear');
    const llamadas = movements.mock.calls.length;
    [...raiz.querySelectorAll('button')].find((boton) => boton.textContent?.includes('Reintentar'))!.click();
    await asentar();
    expect(movements.mock.calls.length).toBeGreaterThan(llamadas);
  });

  it('cambiar de cuenta deja sin verificar hasta la nueva respuesta', async () => {
    movements.mockReturnValueOnce(of(pagina([]))).mockReturnValue(new Subject());

    const { componente, fixture, raiz, enviar } = await montar();
    expect(enviar().disabled).toBe(false);

    componente.elegirCuenta('cta-2');
    await asentar();
    fixture.detectChanges();
    componente.confirmar();

    expect(enviar().disabled).toBe(true);
    expect(raiz.textContent).toContain('Comprobando duplicados en el libro');
    expect(createMovement).not.toHaveBeenCalled();
  });

  it('sin permiso para ver movimientos queda bloqueado', async () => {
    permisos.set([P.movimientos.crear]);

    const { componente, enviar } = await montar();
    componente.confirmar();

    expect(enviar().disabled).toBe(true);
    expect(movements).not.toHaveBeenCalled();
    expect(createMovement).not.toHaveBeenCalled();
  });

  it('revisar en Carga entrega solo las filas nuevas y no crea movimientos', async () => {
    movements.mockReturnValue(of(pagina([delServidor('y', 'Mercado')])));
    const entrega = TestBed.inject(EntregaDeExtracto);
    const disponible = vi.spyOn(entrega, 'entregar');
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    Object.defineProperty(entrega, 'disponible', { value: () => true });

    const { componente } = await montar();
    await componente.revisarEnCarga();

    expect(disponible.mock.calls[0][0].datos['movements']).toHaveLength(1);
    expect(createMovement).not.toHaveBeenCalled();
  });

  it('sin permisos de importación no ofrece revisar en Carga', async () => {
    movements.mockReturnValue(of(pagina([])));

    const { componente, raiz } = await montar();

    expect(componente.puedeRevisarEnCarga()).toBe(false);
    expect(raiz.textContent).not.toContain('Revisar en Carga histórica');
  });

  it('la tabla no cambia mientras importa', async () => {
    movements.mockReturnValue(of(pagina([delServidor('y', 'Mercado')])));
    createMovement.mockReturnValue(new Subject());

    const { componente, marcas } = await montar();
    componente.confirmar();
    await asentar();

    expect(componente.importando()).toBe(true);
    expect(marcas()).toEqual(['Ya existe', '—']);
    expect(createMovement).toHaveBeenCalledTimes(1);
  });
});
