import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../planning-fachada';

@Component({
  selector: 'fin-metas-movil',
  imports: [IconComponent],
  template: `
    <ul
      class="divide-y divide-border overflow-hidden rounded-card bg-card px-1 shadow-card"
      [attr.aria-label]="i18n.t('planning.overview.goals')"
    >
      @for (meta of f.metasDeAhorro(); track meta.clave) {
        <li class="flex min-h-16 items-center gap-3 px-3 py-3" [attr.data-meta]="meta.clave">
          <span class="grid size-10 flex-none place-items-center rounded-xl bg-accent text-primary">
            <fin-icon [name]="meta.icono" />
          </span>
          <div class="grid min-w-0 flex-1 gap-1">
            <strong class="truncate text-sm">{{ meta.nombre }}</strong>
            <span class="truncate text-xs text-muted-foreground tabular-nums"
              >{{ meta.actual }} / {{ meta.total }}</span
            >
            <div class="flex items-center gap-2">
              <div
                class="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuemin="0"
                aria-valuemax="100"
                [attr.aria-valuenow]="meta.porcentaje"
                [attr.aria-label]="
                  i18n.t('planning.overview.progress', { name: meta.nombre, percent: meta.porcentaje })
                "
              >
                <i class="block h-full rounded-full bg-primary" [style.width.%]="meta.porcentaje"></i>
              </div>
              <b class="w-10 flex-none text-end text-xs tabular-nums">{{ meta.porcentaje }} %</b>
            </div>
          </div>
        </li>
      }
    </ul>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'metas' },
})
export class MetasMovilComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
}
