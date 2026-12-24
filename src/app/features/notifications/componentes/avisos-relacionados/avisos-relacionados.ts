import { Component, inject } from '@angular/core';
import { IconComponent } from '@ui/icon';
import { NotificationsFachada } from '../../notifications.fachada';

@Component({
  selector: 'fin-avisos-relacionados',
  imports: [IconComponent],
  host: { class: 'block min-w-0 empty:hidden' },
  template: `
    @if (f.relacionados().length) {
      <section class="grid gap-2" data-slot="avisos-relacionados">
        <h3 class="text-base font-bold">{{ f.i18n.t('notifications.related') }}</h3>
        <ul class="grid gap-1">
          @for (otro of f.relacionados(); track otro.id) {
            <li>
              <button
                type="button"
                class="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring"
                (click)="f.elegirRelacionado(otro.id)"
              >
                <span
                  class="grid size-8 flex-none place-items-center rounded-lg [--icon-size:16px]"
                  [class]="f.presentacion(otro).tono"
                  aria-hidden="true"
                  ><fin-icon [name]="f.icono(otro)"
                /></span>
                <span class="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{{ otro.title }}</span>
                <time class="flex-none text-xs text-muted-foreground tabular-nums" [attr.datetime]="otro.createdAt">{{
                  f.hora(otro)
                }}</time>
              </button>
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class AvisosRelacionadosComponent {
  protected readonly f = inject(NotificationsFachada);
}
