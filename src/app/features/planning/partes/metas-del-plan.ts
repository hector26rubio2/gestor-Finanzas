import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../planning-fachada';

@Component({
  selector: 'fin-metas-del-plan',
  imports: [BarraDeAvanceComponent, IconComponent],
  template: `
    <ul class="grid gap-3" [attr.aria-label]="i18n.t('planning.overview.goals')">
      @for (meta of f.metasDeAhorro(); track meta.clave) {
        <li
          class="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5"
          [attr.data-meta]="meta.clave"
        >
          <span class="grid size-11 flex-none place-items-center rounded-full bg-primary/10 text-primary">
            <fin-icon [name]="meta.icono" />
          </span>
          <div class="grid min-w-0 flex-1 gap-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <strong class="truncate text-sm">{{ meta.nombre }}</strong>
              <b class="text-sm tabular-nums">{{ meta.porcentaje }} %</b>
            </div>
            <span class="text-xs text-muted-foreground tabular-nums">{{ meta.actual }} / {{ meta.total }}</span>
            <fin-barra-de-avance
              [porcentaje]="meta.porcentaje"
              nivel="acento"
              [etiqueta]="i18n.t('planning.overview.progress', { name: meta.nombre, percent: meta.porcentaje })"
            />
          </div>
        </li>
      }
    </ul>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'metas' },
})
export class MetasDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
}
