import { TestBed } from '@angular/core/testing';
import type { ApiProjectedOccurrence } from '@core/api';
import { P } from '@core/modelo';
import { CalendarFachada, type EntradaDeAgenda } from '../../calendar.fachada';
import { esFechaOcurridaValida } from '../../dominio/fecha-de-ocurrencia';
import { diaLocal } from '@core/utils/dates';
import { ObligacionesDeCalendarioComponent } from './obligaciones-de-calendario';

const item: ApiProjectedOccurrence = {
  recurrence: { id: 'arriendo', name: 'Arriendo ficticio' },
  occurrence: '2026-12-05',
  amount: { amount: '900000', currency: 'COP' },
  kind: 1,
};

function montar(conPermiso = true, resultado = true) {
  const materialize = vi.fn(async () => resultado);
  const entrada: EntradaDeAgenda = { tipo: 'recurrente', fecha: item.occurrence, item };
  TestBed.configureTestingModule({
    imports: [ObligacionesDeCalendarioComponent],
    providers: [
      {
        provide: CalendarFachada,
        useValue: {
          can: (permiso: string) => conPermiso && permiso === P.calendario.proyecciones.crear,
          i18n: {
            t: (clave: string, datos?: Record<string, unknown>) => clave + (datos?.date ? ' ' + datos.date : ''),
          },
          claveDeAgenda: () => 'demo',
          fechaCorta: (fecha: string) => fecha,
          importeDeOcurrencia: () => ({ valor: '900000', clase: '' }),
          estadoDe: () => 'prevista',
          tonoDeEstado: () => 'info',
          etiquetaDeEstado: () => 'prevista',
          materialize,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(ObligacionesDeCalendarioComponent);
  fixture.componentRef.setInput('entradas', [entrada]);
  fixture.componentRef.setInput('titulo', 'Pendientes');
  fixture.componentRef.setInput('tour', 'pendientes-demo');
  fixture.detectChanges();
  const raiz = fixture.nativeElement as HTMLElement;
  const abrir = () => {
    raiz.querySelector<HTMLButtonElement>('[data-tour="calendario-materializar"]')!.click();
    fixture.detectChanges();
  };
  const form = () => raiz.querySelector<HTMLFormElement>('[data-slot="confirmar-recurrente"]');
  const campo = () => form()?.querySelector<HTMLInputElement>('input[type="date"]');
  const cancelar = () => {
    form()?.querySelector<HTMLButtonElement>('button[type="button"]')?.click();
    fixture.detectChanges();
  };
  const guardar = async () => {
    form()?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { materialize, abrir, form, campo, guardar, cancelar };
}

describe('confirmación de recurrentes en Calendario', () => {
  it('abrir y cancelar no escriben, incluso si se había seleccionado una fecha', () => {
    const { materialize, abrir, form, campo, cancelar } = montar();
    abrir();
    expect(campo()?.value).toBe('');
    expect(form()?.textContent).toContain('calendar.agenda.materializeAccounting 2026-12-05');
    campo()!.value = '2026-12-04';
    cancelar();
    expect(form()).toBeNull();
    expect(materialize).not.toHaveBeenCalled();
    abrir();
    expect(campo()?.value).toBe('');
  });

  it('sólo envía la fecha ocurrida explícita al confirmar', async () => {
    const { materialize, abrir, form, campo, guardar } = montar();
    abrir();
    campo()!.value = '2026-12-04';
    await guardar();
    expect(materialize).toHaveBeenCalledExactlyOnceWith(item, '2026-12-04');
    expect(form()).toBeNull();
  });

  it('confirmar sin llenar fecha no la deduce de la contable', async () => {
    const { materialize, abrir, guardar } = montar();
    abrir();
    await guardar();
    expect(materialize).toHaveBeenCalledExactlyOnceWith(item, undefined);
  });

  it('no ofrece el formulario sin el permiso de proyecciones', () => {
    const { materialize, abrir, form } = montar(false);
    abrir();
    expect(form()).toBeNull();
    expect(materialize).not.toHaveBeenCalled();
  });

  it('preserva el input para corregir o reintentar tras un fallo', async () => {
    const { materialize, abrir, guardar, campo } = montar(true, false);
    abrir();
    campo()!.value = '2026-12-04';
    await guardar();
    expect(materialize).toHaveBeenCalledExactlyOnceWith(item, '2026-12-04');
    expect(campo()?.value).toBe('2026-12-04');
    expect(campo()?.disabled).toBe(false);
  });

  it('valida días civiles, según la zona del equipo, y los años bisiestos', () => {
    expect(diaLocal(new Date('2028-03-01T04:59:59Z'), 'America/Bogota')).toBe('2028-02-29');
    expect(diaLocal(new Date('2028-03-01T05:00:00Z'), 'America/Bogota')).toBe('2028-03-01');
    expect(esFechaOcurridaValida('2028-02-29', '2028-02-29')).toBe(true);
    expect(esFechaOcurridaValida('2027-02-29', '2028-02-29')).toBe(false);
    expect(esFechaOcurridaValida('2028-03-01', '2028-02-29')).toBe(false);
  });
});
