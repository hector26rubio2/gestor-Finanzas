import { TestBed } from '@angular/core/testing';
import { SwUpdate, type UnrecoverableStateEvent, type VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActualizacionPwa, BUSCAR_VERSION, RECARGAR_PAGINA } from './actualizacion.service';

describe('actualización de la PWA', () => {
  let versiones: Subject<VersionEvent>;
  let irrecuperable: Subject<UnrecoverableStateEvent>;
  let activar: ReturnType<typeof vi.fn>;
  let buscar: ReturnType<typeof vi.fn>;
  let recargar: ReturnType<typeof vi.fn>;
  let habilitado: boolean;

  const crear = () => {
    const servicio = TestBed.inject(ActualizacionPwa);
    servicio.iniciar();
    return servicio;
  };

  beforeEach(() => {
    versiones = new Subject();
    irrecuperable = new Subject();
    vi.useFakeTimers();
    activar = vi.fn().mockResolvedValue(true);
    buscar = vi.fn().mockResolvedValue(false);
    recargar = vi.fn();
    habilitado = true;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: SwUpdate,
          useValue: {
            get isEnabled() {
              return habilitado;
            },
            versionUpdates: versiones,
            unrecoverable: irrecuperable,
            activateUpdate: activar,
          },
        },
        { provide: BUSCAR_VERSION, useValue: buscar },
        { provide: RECARGAR_PAGINA, useValue: recargar },
      ],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const quedar = (estado: DocumentVisibilityState) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(estado);
    document.dispatchEvent(new Event('visibilitychange'));
  };

  it('busca una versión nueva al abrir la app', async () => {
    crear();
    await vi.advanceTimersByTimeAsync(0);
    expect(buscar).toHaveBeenCalledOnce();
  });

  it('busca otra vez al volver a primer plano, no al salir', async () => {
    crear();
    await vi.advanceTimersByTimeAsync(0);
    buscar.mockClear();

    quedar('hidden');
    expect(buscar).not.toHaveBeenCalled();

    quedar('visible');
    expect(buscar).toHaveBeenCalledOnce();
  });

  it('busca otra vez al recuperar la conexión', async () => {
    crear();
    await vi.advanceTimersByTimeAsync(0);
    buscar.mockClear();

    window.dispatchEvent(new Event('online'));

    expect(buscar).toHaveBeenCalledOnce();
  });

  it('sigue buscando cada media hora mientras la app queda abierta', async () => {
    crear();
    await vi.advanceTimersByTimeAsync(0);
    buscar.mockClear();

    await vi.advanceTimersByTimeAsync(29 * 60_000);
    expect(buscar).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(buscar).toHaveBeenCalledOnce();
  });

  it('un fallo al buscar no impide la búsqueda siguiente', async () => {
    buscar.mockRejectedValueOnce(new Error('sin respuesta'));
    const servicio = crear();
    await vi.advanceTimersByTimeAsync(0);
    expect(servicio.versionNueva()).toBe(false);

    quedar('visible');

    expect(buscar).toHaveBeenCalledTimes(2);
  });

  it('una búsqueda que se queda sin respuesta no impide la siguiente', async () => {
    buscar.mockReturnValueOnce(new Promise(() => undefined));
    const servicio = crear();
    await vi.advanceTimersByTimeAsync(0);

    buscar.mockResolvedValueOnce(true);
    quedar('visible');
    await vi.advanceTimersByTimeAsync(0);

    expect(servicio.versionNueva()).toBe(true);
  });

  it('cuenta la respuesta que llega tarde aunque otra búsqueda ya haya terminado', async () => {
    let responder: (encontrada: boolean) => void = () => undefined;
    buscar.mockReturnValueOnce(new Promise<boolean>((resolver) => (responder = resolver)));
    const servicio = crear();
    await vi.advanceTimersByTimeAsync(0);
    quedar('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect(servicio.versionNueva()).toBe(false);

    responder(true);
    await vi.advanceTimersByTimeAsync(0);

    expect(servicio.versionNueva()).toBe(true);
  });

  it('avisa cuando hay una versión lista', () => {
    const servicio = crear();
    expect(servicio.versionNueva()).toBe(false);
    versiones.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'a' },
      latestVersion: { hash: 'b' },
    });
    expect(servicio.versionNueva()).toBe(true);
  });

  it('avisa con la respuesta de la búsqueda aunque el service worker no envíe el evento', async () => {
    const servicio = crear();
    await vi.advanceTimersByTimeAsync(0);
    expect(servicio.versionNueva()).toBe(false);

    buscar.mockResolvedValueOnce(true);
    quedar('visible');
    await vi.advanceTimersByTimeAsync(0);

    expect(servicio.versionNueva()).toBe(true);
  });

  it('ignora eventos que no son de versión lista', () => {
    const servicio = crear();
    versiones.next({ type: 'VERSION_DETECTED', version: { hash: 'b' } });
    expect(servicio.versionNueva()).toBe(false);
  });

  it('al aceptar activa la versión y recarga', async () => {
    const servicio = crear();
    await servicio.actualizar();
    expect(activar).toHaveBeenCalledOnce();
    expect(recargar).toHaveBeenCalledOnce();
  });

  it('marca fallo cuando la instalación de la versión falla', () => {
    const servicio = crear();
    versiones.next({ type: 'VERSION_INSTALLATION_FAILED', version: { hash: 'b' }, error: 'boom' });
    expect(servicio.falloDeInstalacion()).toBe(true);
    expect(servicio.versionNueva()).toBe(false);
  });

  it('recarga ante un estado irrecuperable', () => {
    crear();
    irrecuperable.next({ type: 'UNRECOVERABLE_STATE', reason: 'hash mismatch' });
    expect(recargar).toHaveBeenCalledOnce();
  });

  it('si activar falla igual recarga', async () => {
    activar.mockRejectedValue(new Error('x'));
    const servicio = crear();
    await servicio.actualizar();
    expect(recargar).toHaveBeenCalledOnce();
  });

  it('no escucha nada si el service worker está deshabilitado', () => {
    habilitado = false;
    const servicio = crear();
    versiones.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'a' },
      latestVersion: { hash: 'b' },
    });
    irrecuperable.next({ type: 'UNRECOVERABLE_STATE', reason: 'x' });
    window.dispatchEvent(new Event('online'));
    expect(servicio.versionNueva()).toBe(false);
    expect(recargar).not.toHaveBeenCalled();
    expect(buscar).not.toHaveBeenCalled();
  });
});
