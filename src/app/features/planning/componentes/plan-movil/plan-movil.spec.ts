import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import type { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Pantalla } from '@ui/pantalla';
import { PlanningFachada } from '../../planning.fachada';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { PlanMovilComponent } from './plan-movil';

function vistasFalsas(propia: boolean) {
  const elegir = vi.fn();
  const vistas = {
    opciones: signal([
      { value: '', label: 'Plan sin guardar' },
      { value: 'p1', label: 'Agresivo' },
    ]),
    seleccion: signal(''),
    puedeCrear: signal(true),
    esPropia: signal(propia),
    sinGuardar: signal(propia),
    abrirPanel: vi.fn(),
    guardarCambios: vi.fn(),
    confirmarBorrado: signal(false),
    nombre: signal(''),
    panel: signal(null),
    error: signal(''),
    elegir,
    confirmar: vi.fn(),
  };
  return { vistas: vistas as unknown as VistasGuardadasComponent, elegir };
}

describe('plan móvil', () => {
  async function montar(propia = false) {
    const montado = pruebaRender(PlanMovilComponent, {
      session: sesionDe(),
      providers: [
        provideRouter([]) as unknown as Provider,
        BudgetsFachada,
        PlanningFachada,
        { provide: Pantalla, useValue: { tamano: signal('compacto'), dispositivo: signal('movil') } },
      ],
    });
    const falsas = vistasFalsas(propia);
    montado.fixture.componentRef.setInput('vistas', falsas.vistas);
    montado.cambios();
    const sim = montado.fixture.debugElement.injector.get(PlanningFachada);
    sim.guardarEscenario('Agresivo');
    montado.cambios();
    const raiz: HTMLElement = montado.fixture.nativeElement;
    const abrir = async () => {
      raiz.querySelector<HTMLButtonElement>('[data-slot=plan-movil]')!.click();
      montado.cambios();
      await montado.estable();
    };
    return { ...montado, ...falsas, sim, raiz, abrir };
  }

  const casillas = () => [...document.querySelectorAll<HTMLElement>('[role=menuitemcheckbox]')];

  it('muestra el plan actual y abre el menú con planes y casillas de comparación', async () => {
    const { raiz, abrir } = await montar();
    expect(raiz.querySelector('[data-slot=plan-movil]')!.textContent).toContain('Plan sin guardar');
    await abrir();
    expect(document.querySelector('[role=menu]')).not.toBeNull();
    expect([...document.querySelectorAll('[role=menuitemradio]')].map((n) => n.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
    ]);
    expect(casillas().map((n) => n.getAttribute('aria-checked'))).toEqual(['true', 'true', 'true']);
  });

  it('tocar un escenario alterna su casilla sin eliminarlo', async () => {
    const { abrir, sim, cambios, estable } = await montar();
    await abrir();
    casillas()[2].click();
    cambios();
    await estable();
    expect(sim.escenariosGuardados()).toHaveLength(1);
    expect(sim.escenariosAComparar().map((e) => e.nombre)).not.toContain('Agresivo');
    await abrir();
    expect(casillas()[2].getAttribute('aria-checked')).toBe('false');
  });

  const accion = (texto: string) =>
    [...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find((n) => n.textContent?.trim() === texto);

  it('sin un plan propio no ofrece renombrar ni borrar', async () => {
    const { abrir } = await montar();
    await abrir();
    expect(accion('Renombrar')).toBeUndefined();
    expect(accion('Borrar')).toBeUndefined();
  });

  it.each(['Guardar cambios', 'Renombrar', 'Borrar'])('un plan propio ofrece «%s»', async (texto) => {
    const { abrir, vistas } = await montar(true);
    await abrir();
    accion(texto)!.click();
    expect({
      'Guardar cambios': vi.mocked(vistas.guardarCambios).mock.calls.length === 1,
      Renombrar: vi.mocked(vistas.abrirPanel).mock.calls[0]?.[0] === 'renombrar',
      Borrar: vistas.confirmarBorrado(),
    }).toMatchObject({ [texto]: true });
  });

  it('tocar un plan guardado lo abre', async () => {
    const { abrir, elegir } = await montar();
    await abrir();
    document.querySelectorAll<HTMLElement>('[role=menuitemradio]')[1].click();
    expect(elegir).toHaveBeenCalledWith('p1');
  });
});
