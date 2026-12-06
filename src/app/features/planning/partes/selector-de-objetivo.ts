import { Component, inject } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { I18nService } from '@core/i18n';
import { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { PlanningFachada } from '../planning-fachada';

@Component({
  selector: 'fin-selector-de-objetivo',
  imports: [HlmTabsImports, VistasGuardadasComponent],
  template: `
    <hlm-tabs [tab]="f.planningTab()" (tabActivated)="f.planningTab.set($any($event))">
      <hlm-tabs-list
        data-tour="planificacion-pestanas"
        variant="line"
        class="no-scrollbar w-full justify-start overflow-x-auto"
        [attr.aria-label]="i18n.t('planning.tabsAriaLabel')"
      >
        @for (tab of f.visiblePlanningTabs(); track tab) {
          <button [hlmTabsTrigger]="tab" class="min-h-11 flex-none px-3.5">{{ f.tabLabel(tab) }}</button>
        }
      </hlm-tabs-list>
      @for (tab of f.visiblePlanningTabs(); track tab) {
        <div [hlmTabsContent]="tab" class="hidden"></div>
      }
    </hlm-tabs>
    @if (f.visiblePlanningTabs().length) {
      <fin-vistas-guardadas
        data-tour="planificacion-plan-guardado"
        [tipo]="f.tipoDePlan()"
        [estado]="f.sim.estado()"
        [etiqueta]="i18n.t('planning.plans.label')"
        [vacia]="i18n.t('planning.plans.none')"
        (cargar)="f.sim.restaurar($event.json)"
      />
    } @else {
      <p class="text-sm text-muted-foreground">{{ i18n.t('planning.noAccess') }}</p>
    }
  `,
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'selector-de-objetivo' },
})
export class SelectorDeObjetivoComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
}
