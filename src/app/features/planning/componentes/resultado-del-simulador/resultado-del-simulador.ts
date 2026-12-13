import { Component, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { PlanningFachada } from '../../planning.fachada';

const METRICAS_VISIBLES = 3;

@Component({
  selector: 'fin-resultado-del-simulador',
  template: `
    <dl class="grid grid-cols-3 gap-2" data-slot="resultado-fijo">
      @for (metrica of metricas(); track metrica.label) {
        <div class="grid min-w-0 content-start gap-0.5">
          <dt class="line-clamp-2 text-xs leading-tight text-muted-foreground">{{ metrica.label }}</dt>
          <dd
            class="text-sm font-bold tabular-nums"
            [class.text-success]="metrica.tono === 'bien'"
            [class.text-destructive]="metrica.tono === 'mal'"
          >
            {{ f.valorDeMetrica(metrica) }}
          </dd>
        </div>
      }
    </dl>
  `,
  host: {
    class: 'sticky top-0 z-10 -mx-5 block border-b border-border bg-card px-5 py-3 shadow-card',
    role: 'group',
    '[attr.aria-label]': 'i18n.t("planning.comparisonAriaLabel")',
  },
})
export class ResultadoDelSimuladorComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly metricas = computed(() => this.f.metricas().slice(0, METRICAS_VISIBLES));
}
