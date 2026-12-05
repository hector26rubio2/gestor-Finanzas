import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearRecorridoConDriver } from './recorrido-con-driver';

const TEXTOS = { siguiente: 'Siguiente', anterior: 'Anterior', terminar: 'Terminar', progreso: '{{current}}' };
const PASOS = [{ element: '#objetivo', popover: { title: 'Paso', description: 'Texto' } }];

function darPorCargadasLasHojas(): void {
  for (const ruta of ['vendor/driver.css', 'vendor/tutorial-tema.css']) {
    const enlace = document.createElement('link');
    enlace.dataset['tutorial'] = '';
    enlace.setAttribute('href', new URL(ruta, document.baseURI).href);
    document.head.appendChild(enlace);
  }
}

function pulsarEscape(destino: Element): void {
  for (const tipo of ['keydown', 'keyup'])
    destino.dispatchEvent(new KeyboardEvent(tipo, { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
}

describe('recorrido con driver.js: la tecla Escape', () => {
  let campo: HTMLInputElement;
  let dialogoRecibeEscape: ReturnType<typeof vi.fn<() => void>>;
  const dialogoSeQuedaConLaTecla = (evento: Event) => {
    dialogoRecibeEscape();
    evento.preventDefault();
  };

  beforeEach(() => {
    darPorCargadasLasHojas();
    document.body.innerHTML = '<div id="objetivo"><input /></div><div role="listbox"><button></button></div>';
    campo = document.querySelector('input')!;
    dialogoRecibeEscape = vi.fn<() => void>();
    document.body.addEventListener('keydown', dialogoSeQuedaConLaTecla);
  });

  afterEach(() => {
    document.body.removeEventListener('keydown', dialogoSeQuedaConLaTecla);
    document.body.innerHTML = '';
    document.head.querySelectorAll('link[data-tutorial]').forEach((enlace) => enlace.remove());
  });

  async function arrancar(alCerrar: () => void): Promise<void> {
    const recorrido = await crearRecorridoConDriver(PASOS, TEXTOS, alCerrar);
    await recorrido.arrancar();
    campo.focus();
  }

  it('termina el recorrido aunque un diálogo abierto se quede con la tecla', async () => {
    const alCerrar = vi.fn();
    await arrancar(alCerrar);

    pulsarEscape(campo);

    expect(alCerrar).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.driver-popover')).toBeNull();
    expect(dialogoRecibeEscape).not.toHaveBeenCalled();
  });

  it('una vez cerrado, Escape vuelve a llegar al diálogo', async () => {
    const alCerrar = vi.fn();
    await arrancar(alCerrar);
    pulsarEscape(campo);

    pulsarEscape(campo);

    expect(dialogoRecibeEscape).toHaveBeenCalledTimes(1);
    expect(alCerrar).toHaveBeenCalledTimes(1);
  });

  it('un desplegable abierto se queda con Escape y el recorrido sigue', async () => {
    const alCerrar = vi.fn();
    await arrancar(alCerrar);

    pulsarEscape(document.querySelector('[role=listbox] button')!);

    expect(dialogoRecibeEscape).toHaveBeenCalledTimes(1);
    expect(alCerrar).not.toHaveBeenCalled();
  });
});

describe('recorrido con driver.js: sobre un diálogo abierto', () => {
  beforeEach(() => {
    darPorCargadasLasHojas();
    document.body.innerHTML =
      '<div class="cdk-overlay-container"><div class="cdk-overlay-popover"><div id="objetivo">Campo</div></div></div>';
  });

  afterEach(() => {
    document.body.innerHTML = '';
    document.head.querySelectorAll('link[data-tutorial]').forEach((enlace) => enlace.remove());
  });

  const finDeLaAnimacion = () => new Promise<void>((listo) => setTimeout(listo, 600));

  const dosFotogramas = () =>
    new Promise<void>((listo) => requestAnimationFrame(() => requestAnimationFrame(() => listo())));

  it('el cuadro sigue dentro de la capa del diálogo cuando driver.js recalcula su posición', async () => {
    const recorrido = await crearRecorridoConDriver(PASOS, TEXTOS, vi.fn());
    await recorrido.arrancar();
    const capa = document.querySelector('.cdk-overlay-popover')!;
    await vi.waitFor(() => expect(document.querySelector('.driver-popover')?.parentElement).toBe(capa));

    await finDeLaAnimacion();

    window.dispatchEvent(new Event('resize'));
    await dosFotogramas();

    expect(document.querySelector('.driver-popover')?.parentElement).toBe(capa);
    pulsarEscape(document.body);
  });
});
