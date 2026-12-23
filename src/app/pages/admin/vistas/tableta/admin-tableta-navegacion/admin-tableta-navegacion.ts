import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { RielDeslizableComponent } from '@ui/riel-deslizable/riel-deslizable';
import { AdminFachada } from '../../../admin.fachada';

@Component({
  selector: 'app-admin-tableta-navegacion',
  imports: [HlmButton, HlmTooltip, IconComponent, RielDeslizableComponent],
  host: { class: 'block min-w-0', 'data-slot': 'admin-tableta-navegacion' },
  template: `
    <fin-riel-deslizable [etiqueta]="i18n.t('admin.title')">
      <nav #riel [attr.aria-label]="i18n.t('admin.title')" data-slot="riel-de-secciones" class="min-w-0">
        <ul class="flex w-max min-w-full flex-nowrap items-center gap-1 pb-0.5">
          @for (seccion of fachada.secciones(); track seccion.id) {
            <li class="shrink-0 snap-start">
              <button
                hlmBtn
                size="sm"
                type="button"
                [variant]="fachada.tab() === seccion.id ? 'default' : 'ghost'"
                class="min-h-11 shrink-0 gap-1.5 rounded-lg px-2.5 text-start font-semibold whitespace-nowrap"
                [attr.data-activa]="fachada.tab() === seccion.id"
                [attr.aria-current]="fachada.tab() === seccion.id ? 'page' : null"
                [attr.data-seccion]="seccion.id"
                [hlmTooltip]="i18n.t(seccion.labelKey)"
                (click)="fachada.abrirSeccion(seccion.id)"
              >
                <fin-icon [name]="seccion.icon" class="flex-none" />
                <span class="min-w-0 leading-tight">{{ i18n.t(seccion.labelKey) }}</span>
              </button>
            </li>
          }
        </ul>
      </nav>
    </fin-riel-deslizable>
  `,
})
export class AdminTabletaNavegacionComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  private readonly riel = viewChild<ElementRef<HTMLElement>>('riel');

  constructor() {
    effect(() => {
      const elegido = this.fachada.tab();
      const nav = this.riel()?.nativeElement;
      const riel = nav?.closest<HTMLElement>('[data-slot=pista-riel-tableta]');
      if (!riel) return;
      queueMicrotask(() => {
        const boton = riel.querySelector<HTMLElement>(`[data-seccion="${elegido}"]`);
        if (!boton || !riel.isConnected) return;
        const zona = riel.getBoundingClientRect();
        const item = boton.getBoundingClientRect();
        const dx =
          item.left < zona.left + 8
            ? item.left - zona.left - 8
            : item.right > zona.right - 8
              ? item.right - zona.right + 8
              : 0;
        if (dx && typeof riel.scrollBy === 'function') riel.scrollBy({ left: dx, behavior: 'instant' });
      });
    });
  }
}
