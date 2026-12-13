import { Component, inject } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { I18nService } from '@core/i18n';
import { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';
import { PlanningFachada } from '../../planning.fachada';
import { PlanMovilComponent } from '../plan-movil/plan-movil';

@Component({
  selector: 'fin-selector-de-objetivo',
  imports: [PlanMovilComponent, HlmTabsImports, TiraDePestanasDirective, VistasGuardadasComponent],
  template: `
    <hlm-tabs [tab]="f.planningTab()" (tabActivated)="f.planningTab.set($any($event))">
      <hlm-tabs-list
        finTiraDePestanas
        data-tour="planificacion-pestanas"
        class="no-scrollbar w-full justify-start overflow-x-auto"
        [class]="movil() ? 'h-auto gap-2 bg-transparent p-0.5' : ''"
        [attr.aria-label]="i18n.t('planning.tabsAriaLabel')"
      >
        @for (tab of f.visiblePlanningTabs(); track tab) {
          <button
            [hlmTabsTrigger]="tab"
            class="min-h-11 flex-none px-3.5"
            [class]="
              movil()
                ? 'rounded-full border-border bg-card data-active:border-primary data-active:bg-accent data-active:text-primary data-active:shadow-none'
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
        [tipo]="f.tipoDePlan()"
        [estado]="f.estado()"
        [etiqueta]="i18n.t('planning.plans.label')"
        [vacia]="i18n.t('planning.plans.none')"
        (cargar)="f.restaurar($event.json)"
      />
      @if (movil()) {
        <fin-plan-movil [vistas]="vistas" />
      }
    } @else {
      <p class="text-sm text-muted-foreground">{{ i18n.t('planning.noAccess') }}</p>
    }
  `,
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'selector-de-objetivo' },
})
export class SelectorDeObjetivoComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly movil = this.f.movil;
}
