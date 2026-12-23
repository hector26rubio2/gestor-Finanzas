import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, afterEveryRender, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Pantalla } from '@ui/pantalla';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from './dashboard.fachada';
import { InicioEscritorioComponent } from './vistas/escritorio/inicio-escritorio/inicio-escritorio';
import { InicioMovilComponent } from './vistas/movil/inicio-movil/inicio-movil';
import { InicioTabletaComponent } from './vistas/tableta/inicio-tableta/inicio-tableta';
import { InicioUltraComponent } from './vistas/ultra/inicio-ultra/inicio-ultra';
import { DashboardPeriodo } from './periodo/dashboard-periodo';

const ENLACE_DE_RECIENTES = '[data-retorno-recientes] a[href^="/movements?"]';
const RETORNO_DE_RECIENTES = 'retornoDeRecientes';

@Component({
  providers: [DashboardPeriodo, DashboardFachada],
  imports: [
    NgTemplateOutlet,
    SkeletonComponent,
    InicioMovilComponent,
    InicioTabletaComponent,
    InicioEscritorioComponent,
    InicioUltraComponent,
  ],
  host: {
    class: 'block w-full min-w-0',
    'data-page': 'dashboard',
    '(click)': 'recordarPosicionEnRecientes($event)',
    '[attr.data-columnas-fijas]': 'columnasFijas() ? "" : null',
  },
  template: `
    @if (fachada.periodoParcial()) {
      <p role="status" class="mb-3 rounded-lg border border-border bg-card p-3">
        {{ fachada.i18n.t('dashboard.partialWarning') }}
      </p>
    }
    <ng-template #cargandoInicio>
      <div class="grid gap-3" data-slot="esqueleto-inicio" aria-hidden="true">
        <fin-skeleton tipo="kpi" />
        <fin-skeleton tipo="grafica" />
        <fin-skeleton tipo="lista" />
      </div>
    </ng-template>
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <fin-inicio-movil />
        } @placeholder {
          <ng-container [ngTemplateOutlet]="cargandoInicio" />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <fin-inicio-tableta />
        } @placeholder {
          <ng-container [ngTemplateOutlet]="cargandoInicio" />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <fin-inicio-escritorio />
        } @placeholder {
          <ng-container [ngTemplateOutlet]="cargandoInicio" />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <fin-inicio-ultra />
        } @placeholder {
          <ng-container [ngTemplateOutlet]="cargandoInicio" />
        }
      }
    }
  `,
})
export class DashboardComponent {
  readonly pantalla = inject(Pantalla);
  readonly columnasFijas = computed(() => ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()));
  readonly fachada = inject(DashboardFachada);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly ventana = inject(DOCUMENT).defaultView;
  private readonly router = inject(Router);

  constructor() {
    const destruir = inject(DestroyRef);
    const ventana = this.ventana;
    const navegacion = this.router.currentNavigation();
    const anterior = navegacion?.previousNavigation?.finalUrl?.toString().split(/[?#]/)[0];
    if (!ventana || navegacion?.trigger !== 'popstate' || anterior !== '/movements') return;
    const top: unknown = navegacion.extras.state?.[RETORNO_DE_RECIENTES];
    if (typeof top !== 'number' || !Number.isFinite(top) || top < 0) return;
    const render = afterEveryRender(() => {
      const enlace = this.elemento.querySelector<HTMLAnchorElement>(ENLACE_DE_RECIENTES);
      if (!this.fachada.enResumen() || this.fachada.datos.cargandoPeriodo() || !enlace?.getClientRects().length) return;
      render.destroy();
      ventana.requestAnimationFrame(() => {
        if (destruir.destroyed || !enlace.isConnected) return;
        const estado = { ...ventana.history.state };
        delete estado[RETORNO_DE_RECIENTES];
        ventana.history.replaceState(estado, '');
        enlace.focus({ preventScroll: true });
        // El primer render puede tener una altura menor por los bloques diferidos.
        // No perdemos la posición si el navegador limita la primera solicitud.
        const posicion = top;
        const eventos = new AbortController();
        const observador = new ResizeObserver(restaurar);
        function terminar(): void {
          observador.disconnect();
          eventos.abort();
        }
        function restaurar(): void {
          if (!enlace?.isConnected) {
            terminar();
            return;
          }
          ventana!.scrollTo({ top: posicion, behavior: 'instant' });
          if (Math.abs(ventana!.scrollY - posicion) < 1) terminar();
        }
        destruir.onDestroy(terminar);
        for (const tipo of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
          ventana.addEventListener(tipo, terminar, { once: true, signal: eventos.signal, passive: true });
        }
        observador.observe(this.elemento);
        restaurar();
      });
    });
  }

  protected recordarPosicionEnRecientes(evento: MouseEvent): void {
    const ventana = this.ventana;
    if (
      !ventana ||
      !this.fachada.enResumen() ||
      evento.button !== 0 ||
      evento.ctrlKey ||
      evento.metaKey ||
      evento.shiftKey ||
      evento.altKey
    )
      return;
    const destino = evento.target instanceof Element ? evento.target.closest(ENLACE_DE_RECIENTES) : null;
    if (!destino) return;
    // Conserva navigationId y añade solo el retorno a esta entrada, no al destino.
    ventana.history.replaceState({ ...ventana.history.state, [RETORNO_DE_RECIENTES]: ventana.scrollY }, '');
  }
}
