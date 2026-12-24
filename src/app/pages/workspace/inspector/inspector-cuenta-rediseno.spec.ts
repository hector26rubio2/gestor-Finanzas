import { signal, type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { FEATURES } from '@core/state';
import type { Account } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Pantalla, dispositivoDe, type TamanoDePantalla } from '@ui/pantalla';
import { InspectorComponent } from './inspector';

const AHORROS: Account = {
  id: 'ahorros',
  name: 'Ahorros Personal',
  type: 'savings',
  currency: 'COP',
  openingBalance: 500_000,
};

async function abrir(
  tamano: TamanoDePantalla,
  cuenta: Account = AHORROS,
  tipo: 'account' | 'card' = 'account',
  permisos: string[] = [],
) {
  const montado = pruebaRender(InspectorComponent, {
    session: sesionDe().conCapacidad(
      P.cuentas.ver,
      P.movimientos.ver,
      P.cuentas.editar,
      P.cuentas.deshabilitar,
      ...permisos,
    ),
    data: datosDe({ accounts: [cuenta] }),
    providers: [
      { provide: FEATURES, useValue: { enabled: (feature: string) => feature === 'movements.cashAdvance' } },
      provideRouter([{ path: '**', children: [] }]) as unknown as Provider,
      { provide: Pantalla, useValue: { tamano: signal(tamano), dispositivo: signal(dispositivoDe(tamano)) } },
    ],
    transport: new TransportFalso().responder('POST /api/v1/movements/search', {
      body: { items: [], page: 1, size: 8, total: 0, totalPages: 0, hasNext: false, nextCursor: null },
    }),
  });
  if (tamano === 'ultra') montado.fixture.componentRef.setInput('cuentaEnUltra', true);
  montado.store.inspector.set({ type: tipo, id: cuenta.id });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  return montado;
}

const hoja = () => document.body.querySelector<HTMLElement>('[data-superficie="inspector"]');
const cuerpo = () => hoja()?.textContent ?? '';
const ocurrencias = (texto: string, buscado: string) => texto.split(buscado).length - 1;

describe('detalle de cuenta rediseñado', () => {
  afterEach(() => {
    document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
  });

  it('avisa del saldo que conserva la cuenta antes de desactivarla', async () => {
    const montado = await abrir('expandido');
    const fachada = montado.fixture.componentInstance.f;
    fachada.askDeactivateAccount();
    expect(fachada.confirmDescription()).toContain('500.000');

    fachada.dismissPending();
    const vacia = await abrir('expandido', { ...AHORROS, openingBalance: 0 });
    vacia.fixture.componentInstance.f.askDeactivateAccount();
    expect(vacia.fixture.componentInstance.f.confirmDescription()).not.toContain('saldo de');
  });

  it('en ultrawide preselecciona cuenta y operación sin registrar el movimiento', async () => {
    const boton = (nombre: string) =>
      [...hoja()!.querySelectorAll<HTMLButtonElement>('footer button')].find((el) => el.textContent?.trim() === nombre);

    const ahorros = await abrir('ultra', AHORROS, 'account', [P.movimientos.crear, P.movimientos.avances.crear]);
    expect(boton('Avance de tarjeta')).toBeUndefined();
    expect(boton('Compra de cartera')).toBeUndefined();
    boton('Registrar compra')!.click();
    expect(ahorros.store.form()).toEqual({ kind: 'expense', operationType: 'normal', accountId: 'ahorros' });
    ahorros.fixture.destroy();

    const tarjeta = await abrir('ultra', { ...AHORROS, id: 'tarjeta', type: 'credit' }, 'card', [
      P.movimientos.crear,
      P.movimientos.avances.crear,
      P.movimientos.creditos.crear,
      P.movimientos.pagos.crear,
    ]);
    const peticionesPrevias = tarjeta.transport.peticiones.length;
    boton('Registrar compra')!.click();
    expect(tarjeta.store.form()).toEqual({ kind: 'expense', operationType: 'normal', accountId: 'tarjeta' });
    boton('Avance de tarjeta')!.click();
    expect(tarjeta.store.form()).toEqual({ kind: 'expense', operationType: 'advance', accountId: 'tarjeta' });
    tarjeta.store.form.set(null);
    boton('Compra de cartera')!.click();
    expect(tarjeta.store.form()).toEqual({ kind: 'balance-transfer', accountId: 'tarjeta' });
    expect(tarjeta.transport.peticiones).toHaveLength(peticionesPrevias);
  });

  it('en compacto el inspector sube como hoja inferior', async () => {
    await abrir('compacto');
    expect(hoja()?.getAttribute('data-side')).toBe('bottom');
    expect(hoja()?.style.maxHeight).toBe('90dvh');
    expect(hoja()?.getAttribute('data-slot')).toBe('sheet-content');
  });

  it.each<TamanoDePantalla>(['medio', 'amplio'])('en %s el inspector sigue lateral derecho', async (tamano) => {
    await abrir(tamano);
    expect(hoja()?.getAttribute('data-side')).toBe('right');
  });

  it('el saldo aparece una sola vez', async () => {
    const { store } = await abrir('amplio');
    expect(ocurrencias(cuerpo(), store.money(500_000))).toBe(1);
  });

  it('el nombre de la cuenta aparece una sola vez', async () => {
    await abrir('amplio');
    expect(ocurrencias(cuerpo(), AHORROS.name)).toBe(1);
  });

  it('sin terminación no muestra el texto ni filas vacías', async () => {
    await abrir('amplio');
    expect(cuerpo()).not.toContain('Sin terminación');
    expect(hoja()!.querySelectorAll('dd').length).toBeGreaterThan(0);
    hoja()!
      .querySelectorAll('dd')
      .forEach((dd) => expect(dd.textContent?.trim()).not.toBe('—'));
  });

  it('los datos ocupan todo el ancho en dos columnas', async () => {
    await abrir('amplio');
    const datos = hoja()!.querySelector<HTMLElement>('dl[data-tour="detalle-datos"]')!;
    expect(datos.className).toContain('w-full');
    expect(datos.className).toContain('grid-cols-2');
  });

  it('con terminación la muestra solo en la tarjeta', async () => {
    await abrir('amplio', { ...AHORROS, lastFour: '4321' });
    expect(ocurrencias(cuerpo(), '4321')).toBe(1);
  });

  it('las acciones quedan en un pie fijo con botones de 44px', async () => {
    await abrir('compacto');
    const pie = hoja()!.querySelector<HTMLElement>('[data-slot="acciones-del-detalle"]')!;
    expect(pie).not.toBeNull();
    const botones = pie.querySelectorAll('button');
    expect(botones.length).toBe(2);
    botones.forEach((boton) => expect(boton.className).toContain('min-h-11'));
  });

  it('los movimientos recientes alinean encabezado y lista con el mismo padding', async () => {
    await abrir('amplio');
    const lista = hoja()!.querySelector<HTMLElement>('[data-slot="movimientos-recientes"] ul')!;
    expect(lista.className).toContain('divide-y');
  });

  it('en móvil la moneda va dentro de la tarjeta y no como dato propio', async () => {
    await abrir('compacto');
    expect(hoja()!.querySelector('[data-slot="moneda"]')?.textContent?.trim()).toBe('COP');
    const etiquetas = [...hoja()!.querySelectorAll('dt')].map((dt) => dt.textContent?.trim());
    expect(etiquetas).not.toContain('Moneda');
  });

  it('en tableta la moneda sigue como dato de la cuenta', async () => {
    await abrir('amplio');
    expect(hoja()!.querySelector('[data-slot="moneda"]')).toBeNull();
    const etiquetas = [...hoja()!.querySelectorAll('dt')].map((dt) => dt.textContent?.trim());
    expect(etiquetas).toContain('Moneda');
  });

  it('en móvil el pie de acciones se pega abajo aunque haya poco contenido', async () => {
    await abrir('compacto');
    const pie = hoja()!.querySelector<HTMLElement>('[data-slot="acciones-del-detalle"]')!;
    expect(pie.className).toContain('max-[599.98px]:mt-auto');
  });

  it('en móvil los movimientos recientes usan la fila compacta con icono', async () => {
    await abrir('compacto');
    expect(hoja()!.querySelector('[data-slot="movimientos-recientes"] fin-movimientos-compactos')).not.toBeNull();
  });

  it('en ultra muestra el banco vinculado, la tasa mensual y la prioridad plegada', async () => {
    const { store, cambios } = await abrir(
      'ultra',
      {
        ...AHORROS,
        id: 'visa',
        name: 'Visa Prueba',
        type: 'credit',
        limit: 1_000_000,
        annualRate: 26.8242,
        cutDay: 17,
        dueDay: 5,
        issuerId: 'emisor',
      },
      'card',
    );
    const emisor = () => hoja()?.querySelector('[data-slot="entidad-emisora-en-detalle"]')?.textContent?.trim();
    expect(emisor()).toMatch(/^[—-]$/);
    store.data.update((datos) => ({
      ...datos,
      people: [...datos.people, { id: 'emisor', name: 'Banco Prueba', kind: 'institution', owed: 0, owing: 0 }],
    }));
    cambios();
    expect(emisor()).toBe('Banco Prueba');
    expect(hoja()?.querySelector('[data-slot="tasa-mensual-en-detalle"]')?.textContent).toMatch(/2\s*%/);
    expect(
      hoja()?.querySelector('[data-slot="saldo-panel-cuenta"] fin-bank-card [data-slot="moneda"]')?.textContent?.trim(),
    ).toBe('COP');
    expect(hoja()?.querySelector('[data-slot="fecha-estimada-de-corte"]')?.textContent).toMatch(/\b17\b/);
    expect(hoja()?.querySelector('[data-slot="fecha-limite-extracto"]')?.textContent).toMatch(/\b5\b/);
    const prioridad = hoja()?.querySelector<HTMLButtonElement>('[data-slot="prioridad-de-abono-en-detalle"]');
    expect(prioridad).toBeTruthy();
    expect(document.body.querySelector('[data-slot="popover-prioridad-abono"]')).toBeNull();
    prioridad!.click();
    cambios();
    expect(document.body.querySelectorAll('[data-slot="popover-prioridad-abono"] li').length).toBeGreaterThan(0);
  });
  it('una tarjeta bimoneda abre dos desgloses independientes en ultrawide', async () => {
    const { cambios } = await abrir(
      'ultra',
      { ...AHORROS, id: 'visa-dual', type: 'credit', dualCurrency: true },
      'card',
    );
    const botones = [...hoja()!.querySelectorAll<HTMLButtonElement>('[data-slot="ver-desglose-extracto"]')];
    expect(botones.map((boton) => boton.textContent?.trim())).toEqual(['Desglose en pesos', 'Desglose en dólares']);
    botones[1].click();
    cambios();
    const pop = document.body.querySelector('[data-slot="desglose-extracto-estimado"]');
    expect(pop?.getAttribute('aria-label')).toBe('Desglose en dólares');
    expect(pop?.textContent).toContain('US$');
  });

  it.each([true, false])('respeta el acceso al abono de tarjeta en modo pago (%s)', async (autorizado) => {
    const tarjeta = await abrir(
      'ultra',
      { ...AHORROS, id: 'tarjeta', type: 'credit' },
      'card',
      autorizado ? [P.movimientos.pagos.crear] : [],
    );
    expect(hoja()?.querySelector('[data-slot="inspector-cuenta-ultra"]')).not.toBeNull();

    tarjeta.store.cardPaymentMode.set(true);
    tarjeta.cambios();
    await tarjeta.estable();
    tarjeta.cambios();
    expect(hoja()?.querySelector('[data-slot="inspector-cuenta-ultra"]')).toBeNull();
    expect(!!hoja()?.querySelector('[data-tour="abono-monto"]')).toBe(autorizado);

    tarjeta.store.cardPaymentMode.set(false);
    tarjeta.cambios();
    expect(hoja()?.querySelector('[data-slot="inspector-cuenta-ultra"]')).not.toBeNull();
  });
});
