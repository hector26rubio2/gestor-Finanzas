import { elementoEfectivo } from './esperar-elemento';
import type { CrearRecorrido } from './tutorial.service';

const HOJAS_DE_ESTILO = ['vendor/driver.css', 'vendor/tutorial-tema.css'];

function cargarHoja(ruta: string): Promise<void> {
  const url = new URL(ruta, document.baseURI).href;
  if (document.querySelector(`link[data-tutorial][href="${url}"]`)) return Promise.resolve();
  return new Promise((resolver) => {
    const enlace = document.createElement('link');
    enlace.rel = 'stylesheet';
    enlace.href = url;
    enlace.dataset['tutorial'] = '';
    enlace.onload = () => resolver();
    enlace.onerror = () => resolver();
    document.head.appendChild(enlace);
  });
}

const CAPA_SUPERIOR_DE_CDK = '.cdk-overlay-popover';

function alFrente(elemento: Element | null): void {
  if (!elemento) return;
  const objetivo = document.querySelector('.driver-active-element');
  const capas = objetivo ? [] : document.querySelectorAll(CAPA_SUPERIOR_DE_CDK);
  const destino = objetivo?.closest(CAPA_SUPERIOR_DE_CDK) ?? capas[capas.length - 1] ?? document.body;
  if (elemento.parentElement !== destino) destino.appendChild(elemento);
}

function traerAlFrente(): void {
  alFrente(document.querySelector('.driver-overlay'));
  alFrente(document.querySelector('.driver-popover'));
  document.body.classList.toggle('fin-tour-desplegable', desplegablesDelPaso().length > 0);
}

const DESPLEGABLES = '[role=listbox], [role=menu]';
const DESPLEGABLE_ABIERTO = '[aria-expanded="true"]:is([aria-haspopup="listbox"],[aria-haspopup="menu"])';

function desplegablesDelPaso(): Element[] {
  const activo = document.querySelector('.driver-active-element:not(.driver-no-interaction)');
  if (!activo) return [];
  const controles = [
    ...(activo.matches(DESPLEGABLE_ABIERTO) ? [activo] : []),
    ...Array.from(activo.querySelectorAll(DESPLEGABLE_ABIERTO)),
  ];
  const porId = controles.flatMap((control) =>
    (control.getAttribute('aria-controls') ?? control.getAttribute('aria-owns') ?? '').split(/\s+/).flatMap((id) => {
      const panel = document.getElementById(id);
      return panel?.matches(DESPLEGABLES) ? [panel] : Array.from(panel?.querySelectorAll(DESPLEGABLES) ?? []);
    }),
  );
  if (porId.length || controles.length !== 1 || controles[0].getAttribute('aria-haspopup') !== 'listbox') return porId;
  // Some Spartan selects portal a listbox without a registered aria-controls target.
  if (document.querySelectorAll(DESPLEGABLE_ABIERTO).length !== 1) return [];
  const listasVisibles = Array.from(document.querySelectorAll('hlm-select-content [role=listbox]')).filter(
    (lista) => lista.getClientRects().length > 0,
  );
  return listasVisibles.length === 1 ? listasVisibles : [];
}

function estaEnUnDesplegable(destino: EventTarget | null): boolean {
  return destino instanceof Element && destino.closest(DESPLEGABLES) !== null;
}

export const crearRecorridoConDriver: CrearRecorrido = async (pasos, textos, alCerrar, navegacion) => {
  const [{ driver }] = await Promise.all([import('driver.js'), ...HOJAS_DE_ESTILO.map(cargarHoja)]);
  let ocupado = false;
  let cerrado = false;
  const escuchaDeEscape = new AbortController();
  const vigiaDeLaCapa = new MutationObserver(traerAlFrente);
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    escuchaDeEscape.abort();
    vigiaDeLaCapa.disconnect();
    document.body.classList.remove('fin-tour-desplegable');
    alCerrar();
  };

  const terminarConEscape = (evento: KeyboardEvent) => {
    if (evento.key !== 'Escape' || evento.repeat || estaEnUnDesplegable(evento.target)) return;
    evento.preventDefault();
    evento.stopImmediatePropagation();
    recorrido.destroy();
    cerrar();
  };

  const irA = async (buscar: (indice: number) => Promise<number | null>, mover: (indice: number) => void) => {
    if (ocupado || !navegacion) return;
    ocupado = true;
    try {
      const indice = recorrido.getActiveIndex() ?? 0;
      const destino = await buscar(indice);
      if (destino === null) {
        recorrido.destroy();
        cerrar();
      } else mover(destino);
    } finally {
      ocupado = false;
    }
  };

  const recorrido = driver({
    popoverClass: 'fin-tour',
    showProgress: true,
    allowKeyboardControl: true,
    disableActiveInteraction: true,
    nextBtnText: textos.siguiente,
    prevBtnText: textos.anterior,
    doneBtnText: textos.terminar,
    progressText: textos.progreso,
    steps: pasos.map((paso) => ({
      element: () => elementoEfectivo(document.querySelector(paso.element)) ?? document.body,
      disableActiveInteraction: !paso.interactivo,
      allowedElements: paso.interactivo ? desplegablesDelPaso : undefined,
      popover: paso.popover,
    })),
    onNextClick: navegacion ? () => void irA(navegacion.siguiente, (i) => recorrido.moveTo(i)) : undefined,
    onDoneClick: navegacion ? () => void irA(navegacion.siguiente, (i) => recorrido.moveTo(i)) : undefined,
    onPrevClick: navegacion
      ? () =>
          void irA(
            async (indice) => (await navegacion.anterior(indice)) ?? indice,
            (i) => recorrido.moveTo(i),
          )
      : undefined,
    onPopoverRender: (popover) => alFrente(popover.wrapper),
    onHighlighted: traerAlFrente,
    onDestroyStarted: () => {
      recorrido.destroy();
      cerrar();
    },
    onDestroyed: cerrar,
  });

  return {
    arrancar: async () => {
      const inicio = navegacion ? await navegacion.primero() : 0;
      if (inicio === null) {
        cerrar();
        return;
      }
      window.addEventListener('keydown', terminarConEscape, { capture: true, signal: escuchaDeEscape.signal });
      vigiaDeLaCapa.observe(document.body, {
        childList: true,
        subtree: true,
        attributeFilter: ['aria-expanded', 'aria-controls', 'aria-owns'],
      });
      recorrido.drive(inicio);
    },
  };
};
