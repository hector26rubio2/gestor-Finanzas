import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BrnAutocomplete } from '@spartan-ng/brain/autocomplete';
import { signal } from '@angular/core';
import { NgForm } from '@angular/forms';
import { of } from 'rxjs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { API_TRANSPORT, ApiRequest } from '@core/http/api-http-client';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { AppStore } from '@core/state/store';
import { P } from '@core/modelo/permissions';
import { Dispositivo, Pantalla } from '@ui/pantalla';
import { UiSelectComponent } from '@ui/select';
import { CargaComponent } from './carga';
import { leer, unir } from './borrador';
const p = P.importacion;
async function montar(permisos: string[], activa = true, dispositivo?: Dispositivo) {
  const user = signal({ id: 'u', capabilities: permisos });
  const organization = signal<{ id: string } | null>(null);
  const request = vi.fn((r: ApiRequest) =>
    of(
      r.method === 'GET'
        ? { properties: { people: { items: { properties: { ref: {}, name: {} } } } } }
        : r.path.endsWith('/preview')
          ? {
              puedeConfirmar: true,
              registros: [],
              errores: [],
              totales: { nuevos: 1 },
              grafo: { nodos: [], enlaces: [] },
              detalles: [],
            }
          : { creados: 1, enlazados: 0, omitidos: 0 },
    ),
  );
  TestBed.configureTestingModule({
    providers: [
      {
        provide: AppStore,
        useValue: {
          user,
          data: signal({ people: [{ id: 'abc', name: 'Ana' }], accounts: [] }),
          categories: signal([]),
          organization,
          featureFlagsLoaded: signal(true),
          featureFlags: signal({ import: activa }),
        },
      },
      ...(dispositivo ? [{ provide: Pantalla, useValue: { dispositivo: signal(dispositivo) } }] : []),
      { provide: RemoteBootstrap, useValue: { initialize: vi.fn() } },
      { provide: API_TRANSPORT, useValue: { request } },
    ],
  });
  const f = TestBed.createComponent(CargaComponent);
  await f.whenStable();
  f.detectChanges();
  return { f, c: f.componentInstance, request, user, organization };
}
describe('Carga histórica', () => {
  afterEach(() => vi.restoreAllMocks());
  it('distingue cero de ausencia y rechaza porcentajes enteros en tasas fraccionarias', () => {
    const combinar = (cards: Record<string, unknown>[]) =>
      unir([{ modo: 'archivo', datos: { schemaVersion: 1, cards } }], ['cards']);
    const filas = [{ purchaseApr: 0 }, { purchaseApr: '0.28' }, { ref: 'sin-tasa' }];
    expect(combinar(filas).cards).toEqual(filas);
    expect(() => combinar([...filas, { purchaseApr: 28 }])).toThrow(/cards.*4.*purchaseApr/);
    expect(() => combinar([{ cashAdvanceApr: '28' }])).toThrow(/cashAdvanceApr/);
  });
  it('localiza el codigo conocido y conserva el mensaje original para detalle o fallback', async () => {
    const { c } = await montar([p.ver, p.manual]);
    const original = 'Required field: name';
    expect(c['mensajeDeError']({ code: 'import.field.required', mensaje: original })).toBe(
      'Falta un campo obligatorio.',
    );
    expect(c['mensajeDeError']({ code: 'import.nuevo', mensaje: original })).toBe(original);
    expect(c['mensajeDeError']({ mensaje: original })).toBe(original);
  });

  it('muestra fecha y ruta de errores de forma legible sin modificar los valores del lote', async () => {
    const { c } = await montar([p.ver, p.manual]);
    expect(c['rutaLegible']('$.cards[0].name')).toBe('Tarjetas / #1 / Nombre');
    expect(c['fechaLegible']('2026-01-02')).toBe(
      new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date('2026-01-02T00:00:00Z'),
      ),
    );
  });
  it('abre en tabla un lote grande y mantiene el mapa para lotes normales', async () => {
    const { c } = await montar([p.ver, p.manual, p.previsualizar]);
    const registros = Array.from({ length: 1001 }, (_, i) => ({
      ref: 'accounts:' + i,
      etiqueta: 'Cuenta ' + i,
      coleccion: 'accounts',
      estado: 'nuevo',
    }));
    c.vista.set('Mapa');
    c.plan.set({
      registros,
      grafo: { nodos: [], enlaces: [] },
      errores: [],
      detalles: [],
      aplicadoAntes: null,
      truncado: false,
      totales: {},
      puedeConfirmar: true,
    });
    expect(c['vistaActual']()).toBe('Tabla');
    expect(c.plan()?.registros).toHaveLength(1001);
    c.plan.update((plan) => plan && { ...plan, registros: registros.slice(0, 1) });
    expect(c['vistaActual']()).toBe('Mapa');
  });
  it('usa selectores Spartan en Tableta y preserva la selección de filtros sin escribir', async () => {
    const { c, f, request } = await montar([p.ver, p.manual, p.previsualizar], true, 'tableta');
    c.esquema.update((esquema) => ({
      ...esquema,
      people: { items: { properties: { activo: { type: 'boolean' } }, required: ['activo'] } },
    }));
    c.modo = 'manual';
    c.tipo = 'people';
    c.plan.set({
      registros: [
        { ref: 'uno', etiqueta: 'Uno', coleccion: 'people', estado: 'nuevo' },
        { ref: 'dos', etiqueta: 'Dos', coleccion: 'people', estado: 'duplicado' },
      ],
      grafo: { nodos: [], enlaces: [] },
      errores: [],
      detalles: [],
      aplicadoAntes: null,
      truncado: false,
      totales: {},
      puedeConfirmar: false,
    });
    c.vista.set('Tabla');
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();

    const vista = f.nativeElement as HTMLElement;
    expect(vista.hasAttribute('data-distribucion-amplia')).toBe(true);
    expect(vista.querySelector('.preparacion-carga fin-pie-del-borrador')).not.toBeNull();
    expect(vista.querySelector('.detalle-previa-ultra')).not.toBeNull();
    expect(vista.querySelector('.resumen-carga')?.getAttribute('aria-label')).toBe('Resumen de previsualización');
    expect(vista.querySelector('.filtros-compactos select, #carga-registro-manual select')).toBeNull();
    const selectores = f.debugElement
      .queryAll(By.directive(UiSelectComponent))
      .map((elemento) => elemento.componentInstance as UiSelectComponent);
    expect(selectores.map((selector) => selector.ariaLabel())).toEqual(
      expect.arrayContaining(['Filtrar por estado', 'Filtrar por tipo', 'Filtrar por moneda', 'Filtrar por persona']),
    );
    expect(selectores.some((selector) => selector.ariaLabel() === 'Tipo de registro')).toBe(true);
    expect(vista.querySelector('#carga-registro-manual fin-select')).not.toBeNull();
    selectores.find((selector) => selector.ariaLabel() === 'Filtrar por estado')!.choose('duplicado');
    f.detectChanges();
    expect(c.filtro()).toBe('duplicado');
    expect(c.filas().map(({ ref }) => ref)).toEqual(['people:dos']);
    expect(request.mock.calls.every(([r]) => r.method === 'GET')).toBe(true);
  });
  it('muestra relaciones y pagina desde la cabecera en Tableta sin importar el lote', async () => {
    const { c, f, request } = await montar([p.ver, p.manual, p.previsualizar], true, 'tableta');
    const registros = Array.from({ length: 105 }, (_, i) => ({
      ref: 'accounts:' + i,
      etiqueta: 'Cuenta sintética ' + i,
      coleccion: 'accounts',
      estado: 'nuevo',
    }));
    c.plan.set({
      registros,
      grafo: { nodos: [], enlaces: [] },
      errores: [],
      detalles: [],
      aplicadoAntes: null,
      truncado: false,
      totales: {},
      puedeConfirmar: true,
    });
    c.vista.set('Tabla');
    f.detectChanges();

    const vista = f.nativeElement as HTMLElement;
    const paginador = vista.querySelector('nav[aria-label="Páginas de la tabla"]')!;
    const [anterior, siguiente] = [...paginador.querySelectorAll('button')];
    const filas = () => vista.querySelectorAll('.tabla-relaciones tbody tr');
    expect(vista.getAttribute('data-dispositivo')).toBe('tableta');
    expect(vista.querySelector('.tabla-relaciones thead')?.textContent).toContain('Relación');
    expect(paginador.textContent).toContain('1 de 2');
    expect(anterior.disabled).toBe(true);
    expect(filas()).toHaveLength(100);
    expect(paginador.compareDocumentPosition(filas()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    siguiente.click();
    f.detectChanges();
    expect(paginador.textContent).toContain('2 de 2');
    expect(filas()).toHaveLength(5);
    expect(filas()[0].textContent).toContain('Cuenta sintética 100');
    expect(siguiente.disabled).toBe(true);

    anterior.click();
    f.detectChanges();
    expect(paginador.textContent).toContain('1 de 2');
    expect(request.mock.calls.every(([r]) => r.method === 'GET')).toBe(true);
  });
  it('sincroniza selección y moneda entre vistas sin aplicar el lote en la vista compacta', async () => {
    const { c, request } = await montar([p.ver, p.manual, p.previsualizar], true, 'movil');
    const registros = ['a', 'b'].map((ref) => ({ ref, etiqueta: ref, coleccion: 'accounts', estado: 'nuevo' }));
    const nodos = registros.map((r) => ({
      ...r,
      ref: 'accounts:' + r.ref,
      moneda: r.ref === 'a' ? 'COP' : 'USD',
      saldoHoy: '0',
      saldoDespues: r.ref === 'a' ? '100000' : '1',
      entra: '1',
      sale: '0',
    }));
    c.plan.set({
      registros,
      grafo: {
        nodos,
        enlaces: [{ desde: 'accounts:a', hacia: 'accounts:b', moneda: 'COP', monto: '1', tipo: 'transferencia' }],
      },
      errores: [],
      detalles: [],
      aplicadoAntes: null,
      truncado: false,
      totales: {},
      puedeConfirmar: true,
    });
    expect(c.planConfirmable()).toBe(false);
    c.plan.update(
      (plan) =>
        plan && { ...plan, grafo: { ...plan.grafo, nodos: nodos.map((n) => ({ ...n, entra: n.saldoDespues })) } },
    );
    expect(c.planConfirmable()).toBe(true);
    const llamadas = request.mock.calls.length;
    c.filtrar('', '');
    expect(c.enlaces()).toHaveLength(1);
    expect(c.comparacion().map((s) => s.barras[1].ancho)).toEqual([100, 100]);
    expect(c.rutas()[0].grosor).toBe(6);
    c.moneda.set('USD');
    c.filtrar('', '');
    c.vista.set('Gráfica');
    expect(c.nodo()?.ref).toBe('accounts:b');
    expect(c.enlaces()).toEqual([]);
    c.vista.set('Tabla');
    expect(c.filas().map((r) => r.ref)).toEqual(['accounts:b']);
    expect(request.mock.calls).toHaveLength(llamadas);
  });
  it('vincula al catálogo permitido sin revelar el borrador sin vista previa', async () => {
    const { c } = await montar([p.ver, p.manual, P.personas.ver]);
    c.esquema.set({
      people: { items: { properties: {} } },
      movements: { items: { properties: { counterpartyRef: { 'x-ref': 'people' } } } },
    });
    expect(c.referencias('people')).toEqual([{ name: 'Ana', ref: 'vinculo:abc' }]);
    c.tipo = 'movements';
    c.buscarReferencia('counterpartyRef', 'people', 'An');
    expect(c.referenciasValidas()).toBe(false);
    c.buscarReferencia('counterpartyRef', 'people', 'Ana');
    expect(c.fila['counterpartyRef']).toBe('vinculo:abc');
    expect(c.textoDeReferencia('counterpartyRef', 'people')).toBe('Ana');
    expect(c.referenciasValidas()).toBe(true);
    c.fila['counterpartyRef'] = 'vinculo:eliminada';
    expect(c.referenciasValidas()).toBe(false);
    expect(c.textoDeReferencia('counterpartyRef', 'people')).not.toContain('vinculo:');
    c.cancelar();
    c.actualizar([
      { modo: 'manual', datos: { schemaVersion: 1, movements: [{ ref: 'm', counterpartyRef: 'vinculo:abc' }] } },
    ]);
    expect(c.doc()['people']).toEqual([{ name: 'Ana', ref: 'vinculo:abc' }]);
    expect(c.referencias('movements')).toEqual([]);
  });
  it('permite la misma referencia manual después de limpiar el formulario anterior', async () => {
    const { c, f } = await montar([p.ver, p.manual, P.personas.ver]);
    c.esquema.set({
      people: { items: { properties: { ref: {}, name: {} } } },
      movements: { items: { properties: { counterpartyRef: { 'x-ref': 'people' } } } },
    });
    c.tipo = 'movements';
    f.detectChanges();
    await f.whenStable();

    const obtenerControl = () => f.debugElement.query(By.directive(BrnAutocomplete)).injector.get(BrnAutocomplete);
    c.buscarReferencia('counterpartyRef', 'people', 'Ana');
    f.changeDetectorRef.detectChanges();
    expect(c.fila['counterpartyRef']).toBe('vinculo:abc');
    expect(obtenerControl().value()).toBe('Ana');

    c.agregarEntrada();
    expect(c.lotes()).toHaveLength(1);
    f.changeDetectorRef.detectChanges();
    expect(obtenerControl().value()).toBeNull();

    obtenerControl().select('Ana');
    f.changeDetectorRef.detectChanges();
    expect(c.fila['counterpartyRef']).toBe('vinculo:abc');
    expect(c.referenciasValidas()).toBe(true);
  });

  it('tras agregar un registro manual deja el formulario vacio, intacto y sin envio previo', async () => {
    const { c, f } = await montar([p.ver, p.manual], true, 'escritorio');
    c.esquema.set({ people: { items: { properties: { ref: {}, name: {} }, required: ['ref', 'name'] } } });
    c['cambiarModo']('manual');
    c.tipo = 'people';
    c.fila = { ref: 'a', name: 'Ana' };
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const form = f.debugElement.query(By.directive(NgForm)).injector.get(NgForm);
    expect(form.valid).toBe(true);
    form.controls['name'].markAsTouched();
    form.controls['name'].markAsDirty();
    f.nativeElement
      .querySelector('form#carga-registro-manual')
      .dispatchEvent(new Event('submit', { cancelable: true }));
    f.detectChanges();
    await f.whenStable();
    expect(c.lotes()).toHaveLength(1);
    expect(form.submitted).toBe(false);
    expect(form.pristine).toBe(true);
    expect(form.untouched).toBe(true);
    expect(form.valid).toBe(false);
  });

  it('incluye los responsables vinculados de un reparto una sola vez', async () => {
    const { c } = await montar([p.ver, p.manual, P.personas.ver]);
    c.esquema.set({
      people: { items: { properties: {} } },
      movements: { items: { properties: { shares: { type: 'array' } } } },
    });
    const shares = [{ ref: 'p1', counterpartyRef: 'vinculo:abc', percent: 40 }];
    c.actualizar([
      {
        modo: 'manual',
        datos: {
          schemaVersion: 1,
          movements: [
            { ref: 'm1', shares },
            { ref: 'm2', shares },
          ],
        },
      },
    ]);
    expect(c.doc()['people']).toEqual([{ name: 'Ana', ref: 'vinculo:abc' }]);
  });
  it('un flujo con varios registros los entrega por separado', async () => {
    const { c } = await montar([p.ver, p.manual]);
    c.esquema.set({
      cards: { items: { properties: {} } },
      categories: { items: { properties: {} } },
      movements: { items: { properties: { cardRef: { 'x-ref': 'cards' }, categoryRef: { 'x-ref': 'categories' } } } },
    });
    const compra = (ref: string, amount: string) => ({
      ref,
      date: '2026-03-01',
      kind: 'CardPurchase',
      effect: 'Expense',
      flow: 'Outflow',
      amount,
      currency: 'COP',
      description: 'Compra ' + ref,
      cardRef: 'c',
      categoryRef: 'k',
    });
    const movimientos = [compra('m1', '14000000'), compra('m2', '2222000')];
    c.actualizar([
      {
        modo: 'manual',
        datos: {
          schemaVersion: 1,
          cards: [{ ref: 'c', name: 'Tarjeta' }],
          categories: [{ ref: 'k', name: 'Cartera' }],
          movements: movimientos,
        },
      },
    ]);
    const sinSaldo = { saldoHoy: null, saldoDespues: null, moneda: 'COP', entra: '0', sale: '0' };
    const enlace = {
      desde: 'cards:c',
      hacia: 'categories:k',
      tipo: 'compra',
      monto: '16222000',
      moneda: 'COP',
      movimientos: 2,
    };
    c.plan.set({
      registros: [
        { ref: 'c', etiqueta: 'Tarjeta', estado: 'nuevo', coleccion: 'cards' },
        { ref: 'k', etiqueta: 'Cartera', estado: 'nuevo', coleccion: 'categories' },
        ...movimientos.map((m) => ({ ref: m.ref, etiqueta: m.description, estado: 'nuevo', coleccion: 'movements' })),
      ],
      grafo: {
        nodos: [
          { ref: 'cards:c', etiqueta: 'Tarjeta', tipo: 'card', ...sinSaldo },
          { ref: 'categories:k', etiqueta: 'Cartera', tipo: 'category', ...sinSaldo },
        ],
        enlaces: [enlace],
      },
      errores: [],
      detalles: [
        {
          ref: 'categories:k',
          movimientos: movimientos.map((m) => ({
            ref: m.ref,
            clase: m.kind,
            descripcion: m.description,
            fecha: m.date,
            monto: m.amount,
            moneda: 'COP',
            sentido: 'sale',
            contraparte: '',
            saldoPendiente: null,
          })),
        },
      ],
      aplicadoAntes: null,
      truncado: false,
      totales: {},
      puedeConfirmar: true,
    });
    c.seleccionado.set('categories:k');
    expect(c.registrosDelFlujo(enlace).map((m) => [m.concepto, m.monto])).toEqual([
      ['Compra m1', '14000000'],
      ['Compra m2', '2222000'],
    ]);
  });

  it('prepara el abono a una deuda vinculada sin modificar los importes del lote', async () => {
    const { c } = await montar([p.ver, p.manual, P.personas.ver, P.personas.obligaciones.listar]);
    c.esquema.set({
      people: { items: { properties: {} } },
      obligations: { items: { properties: {} } },
      movements: { items: { properties: { obligationRef: { 'x-ref': 'obligations' } } } },
    });
    c.deudas.set([
      {
        id: 'deuda',
        description: 'Préstamo',
        currency: 'COP',
        openedOn: '2026-01-01',
        counterparty: { id: 'abc', name: 'Ana' },
        direction: 2,
        dueOn: null,
        status: 1,
        interestPolicies: [],
        totalOutstanding: { currency: 'COP', amount: '300' },
      },
    ]);
    const pago = {
      kind: 'LoanRepayment',
      ref: 'm1',
      date: '2026-03-01',
      obligationRef: 'vinculo:deuda',
      capitalPagado: '45',
      interesesPagados: '5',
    };
    c.actualizar([{ modo: 'manual', datos: { schemaVersion: 1, movements: [pago] } }]);
    expect(c.doc()['obligations']).toMatchObject([
      { entries: [{ ref: 'abono-m1', movementRef: 'm1', principalDelta: '-45', interestDelta: '-5' }] },
    ]);
    expect(pago.capitalPagado).toBe('45');
  });
  it('con bandera apagada no solicita datos aunque tenga todos los permisos', async () => {
    const { request, c } = await montar(Object.values(p), false);
    expect(request).not.toHaveBeenCalled();
    expect(c.disponibles()).toHaveLength(0);
  });
  it('sin acceso al módulo no consulta siquiera el esquema', async () => {
    const { request, c } = await montar([p.manual, p.previsualizar]);
    expect(request).not.toHaveBeenCalled();
    expect(c.disponibles()).toHaveLength(0);
  });
  it('confirma directamente sin consultar ni mostrar el plan', async () => {
    const { c, request, f } = await montar([p.ver, p.pegar], true, 'tableta');
    c.modo = 'pegar';
    c['formatoDeLote'].set('tabla');
    c.texto = 'ref\tname\na\tAna';
    c.agregarEntrada();
    f.detectChanges();
    expect(f.nativeElement.textContent).not.toContain('Previsualizar');
    expect(f.nativeElement.textContent).not.toContain('Ana');
    await c.enviar(true);
    expect(request).toHaveBeenCalledTimes(1);
    await c.enviar(false);
    expect(c.confirmacion()).toBe('aplicar');
    expect(request).toHaveBeenCalledTimes(1);
    await c.aceptar();
    expect(c.resultado()).toContain('Carga completada');
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({
        params: { modalidad: 'pegar' },
        body: { schemaVersion: 1, people: [{ ref: 'a', name: 'Ana' }] },
      }),
    );
    expect(c.lotes()).toHaveLength(0);
  });
  it('invalida el plan al modificar lotes y limpia al cambiar permisos', async () => {
    const { c, user, request, f } = await montar([p.ver, p.manual, p.archivos, p.previsualizar]);
    c.agregar('archivo', leer('ref;name\na;"Ana; María"', 'people', c.campos()));
    c.modo = 'manual';
    c.fila = { ref: 'b', name: 'Luis' };
    c.agregarEntrada();
    await c.enviar(true);
    f.detectChanges();
    expect(request).toHaveBeenLastCalledWith(expect.objectContaining({ params: { modalidad: 'archivo,manual' } }));
    expect(c.plan()?.puedeConfirmar).toBe(true);
    c.editar(1);
    expect(c.plan()).toBeNull();
    c.fila['name'] = 'Luisa';
    c.agregarEntrada();
    expect(c.doc()['people']).toEqual([
      { ref: 'a', name: 'Ana; María' },
      { ref: 'b', name: 'Luisa' },
    ]);
    c.actualizar(c.lotes().slice(0, 1));
    expect(c.plan()).toBeNull();
    await c.enviar(true);
    user.set({ id: 'u', capabilities: [p.ver, p.archivos] });
    f.detectChanges();
    expect(c.plan()).toBeNull();
    expect(c.lotes()).toHaveLength(0);
  });
  it('descarta el plan y las referencias al cambiar de organizacion aunque conserve permisos', async () => {
    const { c, f, request, organization } = await montar([p.ver, p.archivos, p.previsualizar]);
    c.agregar('archivo', { schemaVersion: 1, people: [{ ref: 'a', name: 'Origen ficticio' }] });
    await c.enviar(true);
    expect(c.plan()?.puedeConfirmar).toBe(true);
    const total = request.mock.calls.length;
    organization.set({ id: 'destino-ficticio' });
    f.detectChanges();
    await f.whenStable();
    expect(c.acceso()).toBe(false);
    expect(c.plan()).toBeNull();
    expect(c.lotes()).toHaveLength(0);
    expect(c.doc()).toEqual({});
    expect(c.referencias('people')).toEqual([]);
    await c.enviar(false, true);
    expect(request).toHaveBeenCalledTimes(total);

    const nuevaVista = TestBed.createComponent(CargaComponent);
    await nuevaVista.whenStable();
    nuevaVista.detectChanges();
    expect(nuevaVista.componentInstance.acceso()).toBe(true);
    expect(nuevaVista.componentInstance.lotes()).toHaveLength(0);
    expect(nuevaVista.componentInstance.plan()).toBeNull();
  });

  it('no envia la confirmacion abierta si se revoca el permiso antes de decidir', async () => {
    const iniciales = [p.ver, p.archivos, p.previsualizar];
    const { c, user, request, f } = await montar(iniciales);
    c.agregar('archivo', { schemaVersion: 1, people: [{ ref: 'a', name: 'Persona ficticia' }] });
    await c.enviar(true);
    await c.enviar(false);
    expect(c.confirmacion()).toBe('aplicar');
    const total = request.mock.calls.length;
    user.set({ id: 'u', capabilities: [p.ver, p.previsualizar] });
    await c.enviar(false, true);
    f.detectChanges();
    await f.whenStable();
    expect(request).toHaveBeenCalledTimes(total);
    expect(c.confirmacion()).toBeNull();
    expect(c.plan()).toBeNull();
  });
  it('descarga los campos de la plantilla elegida aunque otra colección esté seleccionada', async () => {
    const { c, request } = await montar([p.ver, p.archivos]);
    c.esquema.set({
      people: { items: { required: ['ref', 'name'], properties: { ref: {}, name: {} } } },
      cards: {
        items: {
          required: ['ref', 'creditLimit', 'statementDay'],
          properties: { ref: {}, creditLimit: {}, statementDay: { type: 'integer' } },
        },
      },
    });
    c.tipo = 'people';
    const crear = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:plantilla-qa');
    const descargar = vi.fn<(nombre: string) => void>();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      descargar(this.download);
    });

    c.plantilla('json', 'cards');

    const [blob] = crear.mock.calls[0];
    const texto = await new Promise<string>((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(String(lector.result));
      lector.onerror = () => reject(lector.error);
      lector.readAsText(blob as Blob);
    });
    expect(descargar).toHaveBeenCalledWith('cards.json');
    expect(JSON.parse(texto)).toEqual({
      schemaVersion: 1,
      cards: [{ ref: 'mi-registro-01', creditLimit: '', statementDay: 0 }],
    });
    expect(c.tipo).toBe('people');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('muestra solo los campos de cartera en el cargo y mantiene enums reales para el lote', async () => {
    const { c, f } = await montar([p.ver, p.manual], true, 'escritorio');
    c.esquema.set({
      movements: {
        items: {
          properties: {
            ref: {},
            kind: { enum: ['Expense', 'CardBalanceTransfer', 'CardPayment'] },
            effect: { enum: ['Expense', 'Neutral'] },
            flow: { enum: ['Inflow', 'Outflow'] },
            currency: {},
            date: { format: 'date' },
            amount: {},
            cardRef: {},
            operationRef: {},
            purchaseApr: {},
            installments: { type: 'integer' },
            cardBucket: { enum: ['BalanceTransfer'] },
            balanceTransferCutoff: { format: 'date' },
            sourceOutstanding: {},
            sourcePrincipal: {},
            sourceInterest: {},
          },
          required: ['ref', 'kind', 'effect', 'flow', 'currency', 'date', 'amount'],
        },
      },
    });
    c['cambiarModo']('manual');
    c.tipo = 'movements';
    c.fila = { kind: 'Expense' };
    expect(c.campos()).not.toHaveProperty('balanceTransferCutoff');
    expect(c['opcionesDelCampo'](c.campos()['kind'])).toContainEqual({
      value: 'CardBalanceTransfer',
      label: 'Compra de cartera',
    });
    c.fila = { kind: 'CardBalanceTransfer' };
    f.detectChanges();
    expect(c.campos()).toHaveProperty('balanceTransferCutoff');
    expect(c['campoRequerido']('balanceTransferCutoff')).toBe(true);
    expect(c['campoRequerido']('sourceOutstanding')).toBe(true);
    expect(c['campoRequerido']('sourceInterest')).toBe(false);
    expect(f.nativeElement.querySelector('[data-slot=cartera-manual-aviso]')).not.toBeNull();
    expect(f.nativeElement.querySelector('[data-slot=ayuda-cartera-historica]')).not.toBeNull();
    c.agregarEntrada();
    expect(c.mensaje()).toContain('campos obligatorios');
    expect(c.lotes()).toHaveLength(0);
    c.fila = {
      kind: 'CardBalanceTransfer',
      ref: 'cargo',
      date: '2026-01-02',
      effect: 'Expense',
      flow: 'Outflow',
      currency: 'COP',
      amount: '600000',
      cardRef: 'destino',
      operationRef: 'op',
      purchaseApr: '0',
      installments: '12',
      cardBucket: 'BalanceTransfer',
      balanceTransferCutoff: '2026-01-02',
      sourceOutstanding: '1000000',
    };
    c.agregarEntrada();
    expect(c.mensaje()).toContain('Neutral');
    expect(c.lotes()).toHaveLength(0);
    c.fila['effect'] = 'Neutral';
    c.agregarEntrada();
    c.fila = {
      kind: 'CardPayment',
      ref: 'pago',
      date: '2026-01-02',
      effect: 'Neutral',
      flow: 'Inflow',
      currency: 'COP',
      amount: '600000',
      cardRef: 'origen',
      operationRef: 'op',
    };
    c.agregarEntrada();
    expect(c.doc()['movements']).toEqual([
      expect.objectContaining({
        ref: 'cargo',
        kind: 'CardBalanceTransfer',
        effect: 'Neutral',
        purchaseApr: '0',
        installments: 12,
        operationRef: 'op',
      }),
      expect.objectContaining({
        ref: 'pago',
        kind: 'CardPayment',
        effect: 'Neutral',
        flow: 'Inflow',
        operationRef: 'op',
      }),
    ]);
    expect(c['mensajeDeError']({ code: 'import.balance_transfer.cutoff_mismatch', mensaje: 'detalle real' })).toContain(
      'no coinciden',
    );
  });

  it('rechaza columnas desconocidas, filas incompletas y documentos incompatibles', () => {
    expect(() => leer('ref,x\na,b', 'people', { ref: {} })).toThrow();
    expect(() => leer('ref,name\na', 'people', { ref: {}, name: {} })).toThrow();
    expect(() => unir([{ modo: 'archivo', datos: { schemaVersion: 2 } }], ['people'])).toThrow();
  });
});
