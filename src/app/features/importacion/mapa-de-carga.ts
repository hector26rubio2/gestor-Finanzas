import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import { Component, computed, ElementRef, input, output, signal, viewChild, viewChildren } from '@angular/core';
import { EFMarkerType, FCanvasComponent, FFlowModule, FZoomDirective } from '@foblex/flow';
import { HlmButton } from '@spartan-ng/helm/button';
import type { Plan } from './borrador';

type Nodo = Plan['grafo']['nodos'][number];
export const estilosDelMapa: Record<string, [string, string]> = {
  income: ['Ingresos', '#60a5fa'],
  entity: ['Entidades', '#38bdf8'],
  account: ['Cuentas', '#34d399'],
  cash: ['Efectivo y billeteras', '#a3e635'],
  card: ['Tarjetas', '#fb923c'],
  category: ['Categorías', '#f472b6'],
  person: ['Personas', '#a78bfa'],
  loan: ['Préstamos', '#f59e0b'],
  obligation: ['Deudas', '#f59e0b'],
  investment: ['Inversiones', '#22c55e'],
  budget: ['Presupuestos', '#818cf8'],
  recurrence: ['Recurrencias', '#2dd4bf'],
  valuation: ['Valorizaciones', '#eab308'],
  otro: ['Otros', '#94a3b8'],
};
const colores: Record<string, string> = {
  transferencia: '#38bdf8',
  compra: '#f472b6',
  prestamo: '#a78bfa',
  credito: '#fb923c',
  error: '#fb7185',
};
@Component({
  selector: 'fin-mapa-de-carga',
  imports: [HlmTooltip, HlmButton, IconComponent, UiSelectOrCreateComponent, FFlowModule, FZoomDirective],
  template: `
    @if (escena().nodos.length) {
      <div
        #lienzo
        class="lienzo"
        role="region"
        aria-label="Mapa de relaciones de la carga"
        aria-describedby="ayuda-zoom-carga"
      >
        <p id="ayuda-zoom-carga" class="sr-only">
          Si los nodos quedan pequeños al alejar, búscalos y selecciónalos con el teclado desde el buscador.
        </p>
        <div class="buscador" role="search" aria-label="Buscar en el mapa">
          <fin-select-or-create
            [options]="opcionesBusqueda()"
            [value]="busquedaDelMapa()"
            ariaLabel="Buscar nodo en el mapa"
            placeholder="Busca por nombre, p. ej. CDT"
            [ajustarAncho]="true"
            (valueChange)="encontrarNodo($event)"
          />
        </div>
        <div class="barra" role="group" aria-label="Zoom y centrado del mapa">
          <button
            hlmBtn
            variant="outline"
            size="sm"
            type="button"
            aria-label="Alejar mapa"
            (click)="zoomMapa()?.zoomOut()"
          >
            −
          </button>
          <button hlmBtn variant="outline" size="sm" type="button" (click)="ajustarMapa()">Ajustar al panel</button>
          <button
            hlmBtn
            variant="outline"
            size="sm"
            type="button"
            aria-label="Acercar mapa"
            (click)="zoomMapa()?.zoomIn()"
          >
            +
          </button>
        </div>
        <f-flow #flujo fDraggable (fFullRendered)="ajustarInicial()">
          <f-canvas
            #areaDelMapa
            [position]="posicionBusqueda()"
            [fZoom]="true"
            [fZoomMinimum]="0.2"
            [fZoomMaximum]="2.5"
          >
            <ng-container ngProjectAs="[fConnections]">
              @for (e of escena().enlaces; track $index) {
                <!-- La arista SVG no expone su trazo como trigger: el título conserva el dato sin alterar el lienzo. -->
                <f-connection
                  [fSourceId]="e.desde + '-sale'"
                  [fTargetId]="e.hacia + '-entra'"
                  fType="bezier"
                  [fReassignDisabled]="true"
                  [style.--color-enlace]="e.color"
                  [class.vinculo-documental]="!e.monto"
                  [title]="e.tipo + ' · ' + e.monto + ' ' + e.moneda"
                  [class.atenuada]="enfoque() && enfoque() !== e.desde && enfoque() !== e.hacia"
                  [class.destacada]="enfoque() && (enfoque() === e.desde || enfoque() === e.hacia)"
                >
                  <svg
                    viewBox="0 0 10 10"
                    fMarker
                    [type]="marcadorFinal"
                    [width]="10"
                    [height]="10"
                    [refX]="8"
                    [refY]="5"
                  >
                    <path d="M 0 0 L 9 5 L 0 10 Z" [attr.fill]="e.color" />
                  </svg>
                </f-connection>
              }
            </ng-container>
            <ng-container ngProjectAs="[fNodes]">
              @for (c of escena().carriles; track c.id) {
                <div fNode [fNodeId]="c.id" [fNodePosition]="c.posicion" class="cabecera-carril" aria-hidden="true">
                  <span>{{ c.titulo }}</span><small>{{ c.cantidad }}</small>
                </div>
              }
              @for (n of escena().nodos; track n.ref) {
                <div
                  fNode
                  fDragHandle
                  [fNodeId]="n.ref"
                  [fNodePosition]="n.posicion"
                  class="nodo"
                  [style.--tono]="n.color"
                  [class.atenuado]="focoTipo() && n.tipo !== focoTipo() && seleccion() !== n.ref"
                  (pointerenter)="focoNodo.set(n.ref)"
                  (pointerleave)="focoNodo.set('')"
                >
                  <span
                    fConnector
                    fConnectorType="target"
                    [fConnectorId]="n.ref + '-entra'"
                    fConnectorConnectableSide="left"
                    class="conector entrada"
                    aria-hidden="true"
                  ></span>
                  <span
                    fConnector
                    fConnectorType="source"
                    [fConnectorId]="n.ref + '-sale'"
                    fConnectorConnectableSide="right"
                    [fCanBeConnectedTo]="sinDestinos"
                    class="conector salida"
                    aria-hidden="true"
                  ></span>
                  <button
                    #nodoMapa
                    hlmBtn
                    variant="outline"
                    type="button"
                    hlmTooltip="Arrastra para mover el nodo"
                    [attr.data-ref-mapa]="n.ref"
                    [attr.aria-pressed]="seleccion() === n.ref"
                    (click)="elegir.emit(n.ref)"
                    (focus)="focoNodo.set(n.ref)"
                    (blur)="focoNodo.set('')"
                  >
                    <fin-icon [name]="iconoDe(n.tipo)" />{{ n.etiqueta }}
                  </button>
                  <span class="agarre" aria-hidden="true" hlmTooltip="Arrastra para mover el nodo">⠿</span>
                </div>
              }
            </ng-container>
          </f-canvas>
        </f-flow>
      </div>
    } @else {
      <p>No hay nodos para los filtros actuales.</p>
    }
  `,
  styles: [
    `
      :host {
        display: grid;
        height: 100%;
        min-height: 0;
        min-width: 0;
      }
      .buscador {
        position: absolute;
        z-index: 3;
        inset: 0.65rem auto auto 0.65rem;
        width: min(22rem, calc(100% - 1.3rem));
        padding: 0.25rem;
        border: 1px solid var(--line);
        border-radius: 0.55rem;
        background: var(--surface);
      }
      .barra {
        display: flex;
        position: absolute;
        z-index: 2;
        right: 0.65rem;
        bottom: 0.65rem;
        align-items: center;
        padding: 0.25rem;
        border-radius: 0.55rem;
        border: 1px solid var(--line);
        background: var(--surface);
        gap: 0.4rem;
      }
      @media (max-width: 599px) {
        .barra > button {
          min-width: 44px;
          min-height: 44px;
        }
        .barra {
          max-width: calc(100% - 1.3rem);
        }
        .buscador {
          padding: 0.35rem;
        }
      }
      button[aria-pressed='true'] {
        outline: 2px solid var(--tono, var(--accent));
        outline-offset: 1px;
      }
      .lienzo {
        display: grid;
        grid-template-rows: minmax(0, 1fr);
        position: relative;
        min-height: 0;
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 0.65rem;
        background: var(--bg);
      }
      .cabecera-carril {
        position: absolute;
        box-sizing: border-box;
        width: 224px;
        min-height: 38px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.4rem 0.65rem;
        border: 1px solid var(--line);
        border-radius: 0.55rem;
        background: var(--surface);
        color: var(--muted);
        font-size: 0.85rem;
        font-weight: 650;
        pointer-events: none;
      }
      .cabecera-carril small {
        border: 1px solid var(--line);
        border-radius: 1rem;
        padding: 0 0.38rem;
      }
      f-flow {
        display: block;
        position: relative;
        min-height: 0;
        overflow: hidden;
        cursor: grab;
        touch-action: none;
        background-image: radial-gradient(circle, var(--line) 1px, transparent 1px);
        background-size: 20px 20px;
      }
      .nodo {
        position: absolute;
        display: flex;
        width: 224px;
        min-height: 64px;
        background: var(--surface);
        border: 1px solid var(--tono);
        border-radius: 0.55rem;
        cursor: grab;
      }
      .nodo button {
        flex: 1;
        min-width: 0;
        height: auto;
        min-height: 64px;
        background: transparent;
        border: 0;
        white-space: normal;
        text-align: left;
        justify-content: start;
        padding: 0.3rem 0.45rem;
      }
      .agarre {
        align-self: center;
        margin-inline: 0.3rem;
        font-size: 1rem;
        color: var(--muted);
      }
      .conector {
        position: absolute;
        width: 7px;
        height: 7px;
        top: 50%;
        transform: translateY(-50%);
        border-radius: 50%;
        background: var(--tono);
      }
      .entrada {
        left: -4px;
      }
      .salida {
        right: -4px;
      }
      i {
        flex: none;
        width: 0.55rem;
        height: 0.55rem;
        border-radius: 50%;
        background: var(--tono);
      }
      .nodo.atenuado,
      f-connection.atenuada {
        opacity: 0.24;
      }
      :host ::ng-deep f-connection .f-connection-path {
        stroke: var(--color-enlace);
        stroke-width: 1.7;
        fill: none;
      }
      :host ::ng-deep f-connection.vinculo-documental .f-connection-path {
        stroke-dasharray: 5 4;
      }
      :host ::ng-deep f-connection.destacada .f-connection-path {
        stroke-width: 2.8;
      }
      :host ::ng-deep .f-canvas {
        position: absolute;
        transform-origin: 0 0;
      }
      p {
        font-size: 0.75rem;
        color: var(--muted);
      }
    `,
  ],
})
export class MapaDeCargaComponent {
  readonly grafo = input.required<Plan['grafo']>();
  readonly referencias = input.required<ReadonlySet<string>>();
  readonly seleccion = input('');
  readonly elegir = output<string>();
  protected readonly focoNodo = signal('');
  readonly focoTipo = input('');
  protected readonly enfoque = computed(() => this.focoNodo() || this.seleccion());
  private readonly columnas = ['Origen', 'Cuentas', 'Tarjetas', 'Destino'];
  protected readonly zoomMapa = viewChild(FZoomDirective);
  protected readonly canvas = viewChild(FCanvasComponent);
  private readonly lienzo = viewChild<ElementRef<HTMLElement>>('lienzo');
  private readonly flujo = viewChild<unknown, ElementRef<HTMLElement>>('flujo', { read: ElementRef });
  private readonly areaDelMapa = viewChild<unknown, ElementRef<HTMLElement>>('areaDelMapa', { read: ElementRef });
  private readonly nodosDelMapa = viewChildren<ElementRef<HTMLButtonElement>>('nodoMapa');
  protected readonly posicionBusqueda = signal({ x: 0, y: 0 });
  protected readonly busquedaDelMapa = signal('');
  private versionDeBusqueda = 0;
  protected readonly sinDestinos: string[] = [];
  protected readonly marcadorFinal = EFMarkerType.END_ALL_STATES;
  protected iconoDe(tipo: string): string {
    return (
      (
        {
          income: 'trendUp',
          entity: 'bank',
          account: 'wallet',
          cash: 'cash',
          card: 'accounts',
          category: 'tag',
          person: 'people',
          loan: 'bank',
          obligation: 'bank',
          investment: 'portfolio',
          budget: 'tag',
          recurrence: 'calendar',
          valuation: 'trendUp',
        } as Record<string, string>
      )[tipo] ?? 'movements'
    );
  }
  protected readonly opcionesBusqueda = computed(() =>
    this.escena()
      .nodos.map((n) => ({ value: n.ref, label: n.etiqueta, description: estilosDelMapa[n.tipo][0] }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es') || a.value.localeCompare(b.value)),
  );
  protected encontrarNodo(ref: string): void {
    const version = ++this.versionDeBusqueda;
    this.focoNodo.set('');
    if (!ref) {
      this.busquedaDelMapa.set('');
      this.elegir.emit('');
      return;
    }
    if (!this.opcionesBusqueda().some((n) => n.value === ref)) return;
    this.busquedaDelMapa.set(ref);
    this.elegir.emit(ref);
    requestAnimationFrame(() => {
      if (version !== this.versionDeBusqueda) return;
      this.centrarNodoEnElMapa(ref);
      // La búsqueda es una acción, no el estado del detalle. Volver a elegir
      // el mismo nodo debe centrarlo de nuevo después de mover el mapa.
      this.busquedaDelMapa.set('');
    });
  }
  private centrarNodoEnElMapa(ref: string): void {
    const canvas = this.canvas();
    const area = this.areaDelMapa()?.nativeElement.getBoundingClientRect();
    const flujo = this.flujo()?.nativeElement.getBoundingClientRect();
    const objetivo = this.nodosDelMapa()
      .find(({ nativeElement }) => nativeElement.dataset['refMapa'] === ref)
      ?.nativeElement.getBoundingClientRect();
    if (!canvas || !area || !flujo?.width || !flujo.height || !objetivo?.width) return;

    // La búsqueda no cambia los nodos ni conexiones, así que no espera otro
    // render de Foblex. Medimos el botón real, incluso si se arrastró el nodo.
    const escalaActual = canvas.getScale();
    const x = (objetivo.left + objetivo.width / 2 - area.left) / escalaActual;
    const y = (objetivo.top + objetivo.height / 2 - area.top) / escalaActual;
    canvas.setScale(1);
    canvas.redraw();
    this.posicionBusqueda.set({ x: flujo.width / 2 - x, y: flujo.height / 2 - y });
  }
  private ajustado = false;
  protected ajustarMapa(): void {
    this.canvas()?.fitToScreen({ x: 34, y: 28 }, false);
  }
  protected ajustarInicial(): void {
    const canvas = this.canvas();
    const lienzo = this.lienzo()?.nativeElement;
    if (this.ajustado || !canvas || !lienzo) return;
    this.ajustado = true;
    this.ajustarMapa();
    // Un control de 64 px conserva al menos 24 px en la apertura. El usuario
    // puede pedir la vista general con «Ajustar al panel» o navegar por búsqueda.
    const escalaLegible = 0.4;
    requestAnimationFrame(() => {
      // Foblex termina el ajuste de su vista antes del siguiente repintado.
      if (this.canvas() !== canvas || canvas.getScale() >= escalaLegible) return;
      canvas.setScale(escalaLegible, { x: lienzo.clientWidth / 2, y: lienzo.clientHeight / 2 });
      canvas.redraw();
    });
  }
  protected readonly escena = computed(() => {
    const refs = this.referencias();
    const g = this.grafo();
    const aristas = g.enlaces.filter((e) => refs.has(e.desde) && refs.has(e.hacia));
    const salidas = new Set(aristas.map((e) => e.desde)),
      entradas = new Set(aristas.map((e) => e.hacia));
    const grupos: (Nodo & { tipo: string; color: string })[][] = [[], [], [], []];
    const conteo = new Map<string, number>();
    for (const n of g.nodos) {
      if (!refs.has(n.ref)) continue;
      const tipo = n.tipo && estilosDelMapa[n.tipo] ? n.tipo : 'otro';
      const carril = ['account', 'cash'].includes(tipo)
        ? 1
        : tipo === 'card'
          ? 2
          : tipo === 'income' || (salidas.has(n.ref) && !entradas.has(n.ref))
            ? 0
            : 3;
      grupos[carril].push({ ...n, tipo, color: estilosDelMapa[tipo][1] });
      conteo.set(tipo, (conteo.get(tipo) ?? 0) + 1);
    }
    const vecinos = new Map<string, Set<string>>();
    for (const { desde, hacia } of aristas) {
      if (desde === hacia) continue;
      for (const [ref, vecino] of [
        [desde, hacia],
        [hacia, desde],
      ]) {
        const conjunto = vecinos.get(ref) ?? new Set<string>();
        conjunto.add(vecino);
        vecinos.set(ref, conjunto);
      }
    }
    const comparar = (a: Nodo, b: Nodo) => a.etiqueta.localeCompare(b.etiqueta, 'es') || a.ref.localeCompare(b.ref);
    for (const grupo of grupos) grupo.sort(comparar);
    const rangos = new Map<string, number>();
    const actualizarRangos = (grupo: Nodo[]) => {
      grupo.forEach((n, i) => rangos.set(n.ref, grupo.length < 2 ? 0.5 : i / (grupo.length - 1)));
    };
    grupos.forEach(actualizarRangos);
    for (const recorrido of [
      [1, 2, 3, 0],
      [2, 1, 0, 3],
      [1, 2, 3, 0],
    ]) {
      for (const col of recorrido) {
        const grupo = grupos[col];
        const pesos = new Map(
          grupo.map((n) => {
            const posiciones = [...(vecinos.get(n.ref) ?? [])].map((ref) => rangos.get(ref) ?? 0.5);
            const peso = posiciones.length ? posiciones.reduce((a, b) => a + b, 0) / posiciones.length : 0.5;
            return [n.ref, peso] as const;
          }),
        );
        grupo.sort((a, b) => (pesos.get(a.ref) ?? 0.5) - (pesos.get(b.ref) ?? 0.5) || comparar(a, b));
        actualizarRangos(grupo);
      }
    }
    const anchoEntreCarriles = 336;
    const pasoVertical = 82;
    const maxFilas = Math.max(1, ...grupos.map((grupo) => grupo.length));
    const carriles = grupos.flatMap((grupo, col) =>
      grupo.length
        ? [
            {
              id: 'carril-de-carga-' + col,
              titulo: this.columnas[col],
              cantidad: grupo.length,
              posicion: { x: col * anchoEntreCarriles, y: 0 },
            },
          ]
        : [],
    );
    const nodos = grupos.flatMap((grupo, col) => {
      // Centrar los carriles cortos evita que todas las líneas queden concentradas arriba.
      const inicio = 70 + ((maxFilas - grupo.length) * pasoVertical) / 2;
      return grupo.map((n, fila) => ({
        ...n,
        posicion: { x: col * anchoEntreCarriles, y: inicio + fila * pasoVertical },
      }));
    });
    const enlaces = aristas
      .filter((e) => e.desde !== e.hacia)
      .map((e) => ({ ...e, color: colores[e.tipo] ?? '#94a3b8' }));
    const tipos = [...conteo].map(([clave, cantidad]) => ({
      clave,
      cantidad,
      etiqueta: estilosDelMapa[clave][0],
      color: estilosDelMapa[clave][1],
    }));
    return { nodos, enlaces, tipos, carriles };
  });
}
