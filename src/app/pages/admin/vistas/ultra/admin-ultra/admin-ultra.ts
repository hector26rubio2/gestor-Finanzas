import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HlmButton } from '@spartan-ng/helm/button';
import { UsuariosUltraComponent } from '../../../componentes/usuarios-ultra/usuarios-ultra';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../../../admin.fachada';
import { SeccionDeAdminComponent } from '../../../componentes/seccion-de-admin/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../../../componentes/selector-de-organizacion/selector-de-organizacion';

@Component({
  selector: 'app-admin-ultra',
  imports: [HlmButton, IconComponent, SeccionDeAdminComponent, SelectorDeOrganizacionComponent, UsuariosUltraComponent],
  host: {
    class: 'grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] items-stretch gap-3',
    'data-slot': 'admin-ultra',
    'data-page': 'admin',
    'data-columnas-fijas': '',
  },
  template: `
    <header class="min-w-0 rounded-card border border-border bg-card px-4 py-2.5" data-slot="cabecera-admin-ultra">
      <div class="flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <div class="min-w-0" data-tour="admin-titulo">
          <h1 class="font-display text-xl leading-tight font-semibold tracking-tight">{{ i18n.t('admin.title') }}</h1>
          <p class="text-xs text-muted-foreground">{{ i18n.t('admin.subtitle') }}</p>
        </div>
        @if (fachada.organizationOptions().length) {
          <app-selector-de-organizacion class="w-[27rem] max-w-full" [barra]="true" />
        }
      </div>
      <nav
        class="mt-2 flex min-w-0 flex-wrap items-center gap-1.5 border-t border-border pt-2"
        data-slot="riel-de-admin"
        [attr.aria-label]="i18n.t('admin.title')"
      >
        @for (seccion of fachada.secciones(); track seccion.id) {
          <button
            hlmBtn
            size="sm"
            type="button"
            class="min-h-9 gap-2"
            [variant]="fachada.tab() === seccion.id ? 'default' : 'ghost'"
            [attr.data-activa]="fachada.tab() === seccion.id"
            [attr.aria-current]="fachada.tab() === seccion.id ? 'page' : null"
            [attr.data-seccion]="seccion.id"
            (click)="fachada.abrirSeccion(seccion.id)"
          >
            <fin-icon [name]="seccion.icon" />
            {{ i18n.t(seccion.labelKey) }}
          </button>
        }
      </nav>
    </header>
    @if (fachada.tab() === 'users') {
      <app-admin-usuarios-ultra />
    } @else {
      <div
        class="relative flex min-h-0 min-w-0 flex-col"
        [class]="
          fachada.tab() === 'roles' ||
          fachada.tab() === 'flags' ||
          fachada.tab() === 'audit' ||
          fachada.tab() === 'errors' ||
          fachada.tab() === 'organizations'
            ? 'overflow-hidden [@media(max-height:690px)]:overflow-y-auto'
            : 'overflow-y-auto'
        "
        data-slot="zona-de-seccion"
      >
        <app-seccion-de-admin [ultrawide]="true" />
      </div>
    }
  `,
})
export class AdminUltraComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
}
