import { Component, effect, inject, input, viewChild } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { I18nService } from '@core/i18n';
import { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';
import { leerEstado } from '../../dominio/simulador-estado';
import { leerFotos, mismoPlanPublicable } from '../../dominio/historial-del-plan';
import { PlanningFachada } from '../../planning.fachada';
import { PlanMovilComponent } from '../plan-movil/plan-movil';

@Component({
  selector: 'fin-selector-de-objetivo',
  imports: [PlanMovilComponent, HlmTabsImports, TiraDePestanasDirective, VistasGuardadasComponent],
  styles: [
    `
      :host(.ultra-barra-plan) {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(16rem, auto);
        align-items: center;
      }

      :host(.ultra-barra-plan.plan-barra-dos-filas) {
        display: contents;
      }

      :host(.ultra-barra-plan.plan-barra-dos-filas) > hlm-tabs {
        grid-column: 1 / -1;
        min-width: 0;
      }

      :host(.ultra-barra-plan.plan-barra-dos-filas) > fin-vistas-guardadas {
        min-width: 0;
      }

      :host(.ultra-barra-plan.plan-acciones-compactas) button {
        padding-inline: 0.375rem;
      }

      :host(.ultra-barra-plan) [data-tour='planificacion-pestanas'] {
        height: auto;
        align-items: center;
      }

      :host(.ultra-barra-plan) [data-tour='planificacion-pestanas'] [data-slot='tabs-trigger'] {
        height: auto;
        align-items: center;
      }
    `,
  ],
  template: `
    <hlm-tabs [tab]="f.planningTab()" (tabActivated)="f.planningTab.set($any($event))">
      <hlm-tabs-list
        finTiraDePestanas
        [soloScrollInterno]="barraDosFilas()"
        data-tour="planificacion-pestanas"
        class="no-scrollbar w-full justify-start overflow-x-auto"
        [class]="movil() ? 'h-auto gap-2 bg-transparent p-0.5' : ultra() ? 'grid auto-cols-fr grid-flow-col gap-1' : ''"
        [attr.aria-label]="i18n.t('planning.tabsAriaLabel')"
      >
        @for (tab of f.visiblePlanningTabs(); track tab) {
          <button
            [hlmTabsTrigger]="tab"
            class="min-h-11 flex-none px-3.5"
            [class]="
              movil()
                ? 'rounded-full border-border bg-card data-active:border-primary data-active:bg-accent data-active:text-primary data-active:shadow-none'
                : ultra()
                  ? 'min-w-0 w-full'
                  : ''
            "
          >
            {{ f.tabLabel(tab) }}
          </button>
        }
      </hlm-tabs-list>
      @for (tab of f.visiblePlanningTabs(); track tab) {
        <div [hlmTabsContent]="tab" class="hidden"></div>
      }
    </hlm-tabs>
    @if (f.visiblePlanningTabs().length) {
      <fin-vistas-guardadas
        #vistas
        data-tour="planificacion-plan-guardado"
        [style.display]="movil() ? 'none' : null"
        [class.min-w-0]="ultra()"
        [tipo]="f.tipoDePlan()"
        [formulariosFlotantes]="ultra()"
        [accionesCompactas]="accionesCompactas()"
        [estado]="estadoUltrawide() ?? f.estado()"
        [seleccionInicial]="planInicial()"
        [etiqueta]="i18n.t('planning.plans.label')"
        [vacia]="i18n.t('planning.plans.none')"
        (cargar)="f.restaurar($event.json)"
        (estadoGuardado)="confirmarCierreGuardado($event)"
      />
      @if (movil()) {
        <fin-plan-movil [vistas]="vistas" />
      }
    } @else {
      <p class="text-sm text-muted-foreground">{{ i18n.t('planning.noAccess') }}</p>
    }
  `,
  host: {
    class: 'flex min-w-0 flex-col gap-3',
    'data-slot': 'selector-de-objetivo',
    '[class.ultra-barra-plan]': 'ultra()',
    '[class.plan-acciones-compactas]': 'accionesCompactas()',
    '[class.plan-barra-dos-filas]': 'barraDosFilas()',
  },
})
export class SelectorDeObjetivoComponent {
  readonly ultra = input(false);
  readonly accionesCompactas = input(false);
  readonly barraDosFilas = input(false);
  readonly planInicial = input<{ readonly id: string; readonly base: string | null }>();
  private readonly vistas = viewChild(VistasGuardadasComponent);
  estadoDelSelector(): { id: string; base: string | null } | undefined {
    const vistas = this.vistas();
    return vistas ? { id: vistas.seleccion(), base: vistas.guardado() } : undefined;
  }
  planPropioGuardado(): string {
    const vistas = this.vistas();
    return vistas?.esPropia() && mismoPlanPublicable(vistas.guardado(), vistas.estado()) ? vistas.seleccion() : '';
  }
  cargandoPlan(): boolean {
    return this.vistas()?.cargandoSeleccion() ?? false;
  }
  readonly estadoUltrawide = input<string | null>(null);
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly movil = this.f.movil;
  private readonly compartirVistas = effect((alLimpiar) => {
    const vistas = this.vistas() ?? null;
    this.f.vistasGuardadas.set(vistas);
    alLimpiar(() => this.f.vistasGuardadas.update((actual) => (actual === vistas ? null : actual)));
  });
  protected confirmarCierreGuardado(estado: string): void {
    if (this.ultra() || this.estadoUltrawide() !== null)
      this.f.fotosDelPlan.set(leerFotos(leerEstado(estado)?.fotosDelPlan));
  }
}
