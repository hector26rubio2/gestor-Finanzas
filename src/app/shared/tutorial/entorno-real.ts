import type { Router } from '@angular/router';
import type { Movement } from '@core/modelo/view-model';
import type { AppStore } from '@core/state/store';
import type { TipoDeEntidad } from '@core/state/entidad-seleccionada';
import type { EntidadDeGuia, FormularioDeGuia } from './catalogo-de-guias';
import { esVisible, esperarElemento } from './esperar-elemento';
import type { EntornoDelMotor } from './motor-de-guias';

const PAUSA_ENTRE_FORMULARIOS = 60;

const pausa = (milisegundos: number) => new Promise<void>((resolver) => setTimeout(resolver, milisegundos));

function resolverFormulario(
  store: AppStore,
  formulario: FormularioDeGuia,
  con: 'tarjeta' | 'inversion' | undefined,
): FormularioDeGuia | null {
  const datos = store.data();
  if (con === 'tarjeta') {
    const tarjeta = datos.accounts.find((cuenta) => cuenta.type === 'credit');
    return tarjeta ? { ...formulario, accountId: tarjeta.id } : formulario;
  }
  if (con === 'inversion') {
    const inversion = datos.investments[0];
    return inversion ? { ...formulario, targetId: inversion.id } : null;
  }
  return formulario;
}

function resolverEntidad(
  store: AppStore,
  entidad: EntidadDeGuia,
  puedeCompartir: (movimiento: Movement) => boolean,
): { tipo: TipoDeEntidad; id: string } | null {
  const datos = store.data();
  const movimientos = store.movimientosConocidos();
  const candidato: { tipo: TipoDeEntidad; id: string | undefined } =
    entidad === 'movimiento'
      ? {
          tipo: 'movement',
          id: (movimientos.find(puedeCompartir) ?? movimientos.find((m) => !m.anulado) ?? movimientos[0])?.id,
        }
      : entidad === 'tarjeta'
        ? { tipo: 'card', id: datos.accounts.find((cuenta) => cuenta.type === 'credit')?.id }
        : entidad === 'cuenta'
          ? { tipo: 'account', id: datos.accounts.find((cuenta) => cuenta.type !== 'credit')?.id }
          : entidad === 'persona'
            ? {
                tipo: 'person',
                id: (datos.people.find((persona) => persona.owed > 0 || persona.owing > 0) ?? datos.people[0])?.id,
              }
            : { tipo: 'investment', id: datos.investments[0]?.id };
  return candidato.id ? { tipo: candidato.tipo, id: candidato.id } : null;
}

export function crearEntornoReal(
  router: Router,
  store: AppStore,
  seccionActual: () => string,
  puedeCompartir: (movimiento: Movement) => boolean,
  cargarInversiones: () => Promise<boolean>,
): EntornoDelMotor {
  return {
    seccionActual,
    navegar: async (ruta, params) => {
      await router.navigate(['/' + ruta], params ? { queryParams: params } : {});
    },
    abrirFormulario: async (accion) => {
      if (accion.con === 'inversion' && !(await cargarInversiones())) return false;
      const formulario = resolverFormulario(store, accion.form, accion.con);
      if (!formulario) return false;
      if (store.form()) {
        store.form.set(null);
        await pausa(PAUSA_ENTRE_FORMULARIOS);
      }
      store.form.set(formulario);
      return true;
    },
    inspeccionar: async (entidad) => {
      if (entidad === 'inversion' && !(await cargarInversiones())) return false;
      if (entidad === 'persona' && store.inspector()?.type === 'person') return true;
      if (entidad === 'persona' && document.querySelector('[data-slot="directorio-personas-ultra"]')) {
        const selector = '[data-persona-con-prestamo]';
        await esperarElemento(selector, 1500);
        const id = document.querySelector(selector)?.getAttribute('data-persona-con-prestamo');
        if (id) {
          store.inspect('person', id);
          return true;
        }
      }
      const objetivo = resolverEntidad(store, entidad, puedeCompartir);
      if (!objetivo) return false;
      store.inspect(objetivo.tipo, objetivo.id);
      return true;
    },
    cerrarFormulario: async () => {
      if (!store.form()) return;
      store.form.set(null);
      await pausa(PAUSA_ENTRE_FORMULARIOS);
    },
    cerrarInspector: () => {
      store.inspector.set(null);
      store.cardPaymentMode.set(false);
    },
    clic: async (selector) => {
      if (selector === '[data-tour="persona-prestamo-detalle"]') await esperarElemento(selector, 1500);
      const elemento = document.querySelector<HTMLElement>(selector);
      if (!elemento) return false;
      // These markers live on the reusable component; its inner button owns the click.
      const control = elemento.matches('fin-boton-de-alta') ? elemento.querySelector('button') : elemento;
      if (!control || (control instanceof HTMLButtonElement && control.disabled)) return false;
      control.click();
      return true;
    },
    escape: () => {
      const destino = document.activeElement ?? document.body;
      destino.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    },
    existe: (selector) => esVisible(document.querySelector(selector)),
    esperar: esperarElemento,
  };
}
