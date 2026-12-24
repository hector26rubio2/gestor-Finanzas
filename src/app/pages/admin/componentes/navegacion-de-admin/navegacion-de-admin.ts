import { Component, ElementRef, afterRenderEffect, inject, input, model, viewChild } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../../admin.fachada';
import { SelectorDeOrganizacionComponent } from '../selector-de-organizacion/selector-de-organizacion';

@Component({
  selector: 'app-navegacion-de-admin',
  imports: [IconComponent, SelectorDeOrganizacionComponent],
  host: {
    '[class]':
      "columna() ? 'grid min-h-0 min-w-0 content-start gap-3 overflow-y-auto rounded-card bg-card p-3 shadow-card' : 'flex min-w-0 flex-wrap items-end gap-3'",
    'data-slot': 'navegacion-de-admin',
    'data-tour': 'admin-titulo',
  },
  template: `
    <h1 class="sr-only">{{ i18n.t('admin.title') }}</h1>
    <app-selector-de-organizacion [class]="columna() ? 'border-b border-border pb-3' : 'w-56 max-w-full'" />
    <nav
      #riel
      class="min-w-0"
      [class]="columna() ? '' : 'flex-1 overflow-x-auto rounded-xl bg-muted p-1'"
      data-slot="riel-de-admin"
      [attr.aria-label]="i18n.t('admin.title')"
    >
      <ul
        class="flex gap-1"
        [class]="
          columna() ? 'flex-col' : 'w-max pointer-fine:w-auto pointer-fine:flex-wrap pointer-fine:[&_fin-icon]:hidden'
        "
      >
        @for (seccion of fachada.secciones(); track seccion.id) {
          <li>
            <button
              type="button"
              [class]="clases()"
              [attr.data-seccion]="seccion.id"
              [attr.data-activa]="!delegacion() && fachada.tab() === seccion.id"
              [attr.aria-current]="!delegacion() && fachada.tab() === seccion.id ? 'page' : null"
              (click)="delegacion.set(false); fachada.abrirSeccion(seccion.id)"
            >
              <fin-icon [name]="$any(seccion.icon)" class="flex-none" />
              <span class="min-w-0 flex-1 leading-tight">{{ i18n.t(seccion.labelKey) }}</span>
            </button>
          </li>
        }
        @if (conDelegacion()) {
          <li>
            <button
              type="button"
              [class]="clases()"
              [attr.aria-current]="delegacion() ? 'page' : null"
              (click)="delegacion.set(true)"
            >
              <fin-icon name="shield" class="flex-none" />
              <span class="min-w-0 flex-1 leading-tight">Delegación</span>
            </button>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class NavegacionDeAdminComponent {
  readonly columna = input(false);
  readonly conDelegacion = input(false);
  readonly delegacion = model(false);
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  private readonly riel = viewChild<ElementRef<HTMLElement>>('riel');

  constructor() {
    afterRenderEffect(() => {
      this.fachada.tab();
      this.fachada.secciones();
      if (this.columna()) return;
      const riel = this.riel()?.nativeElement;
      const activa = riel?.querySelector<HTMLElement>('[aria-current=page]');
      if (riel && activa) riel.scrollLeft = activa.offsetLeft - riel.offsetLeft - 48;
    });
  }

  protected clases(): string {
    const comun =
      'flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-start text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:font-semibold aria-[current=page]:text-primary';
    return this.columna()
      ? `${comun} hover:bg-accent/60 aria-[current=page]:bg-accent`
      : `${comun} whitespace-nowrap hover:bg-card/60 aria-[current=page]:bg-card aria-[current=page]:shadow-card`;
  }
}
