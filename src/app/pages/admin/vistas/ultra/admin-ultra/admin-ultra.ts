import { Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SessionApi } from '@core/api';
import { AdministracionDeOrganizacionComponent } from '../../../componentes/administracion-de-organizacion/administracion-de-organizacion';
import { I18nService } from '@core/i18n';
import { HlmButton } from '@spartan-ng/helm/button';
import { UsuariosUltraComponent } from '../../../componentes/usuarios-ultra/usuarios-ultra';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../../../admin.fachada';
import { SeccionDeAdminComponent } from '../../../componentes/seccion-de-admin/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../../../componentes/selector-de-organizacion/selector-de-organizacion';

@Component({
  selector: 'app-admin-ultra',
  imports: [
    HlmButton,
    IconComponent,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
    UsuariosUltraComponent,
    AdministracionDeOrganizacionComponent,
  ],
  host: {
    class: 'grid flex-1 min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] items-stretch gap-3',
    '[attr.data-slot]': "compacto() ? 'admin-vista-compacta' : 'admin-ultra'",
    '[attr.data-page]': "compacto() ? null : 'admin'",
    '[attr.data-columnas-fijas]': "compacto() ? null : ''",
  },
  styles: [
    '@media (min-width: 2200px) and (max-height: 800px) { :host(:has(.cabecera-roles-en-una-fila)) { row-gap: 0.375rem; } .cabecera-roles-en-una-fila { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; column-gap: 1.25rem; align-items: center; padding-block: 0.25rem; } .cabecera-roles-en-una-fila > div { display: contents; } .cabecera-roles-en-una-fila > nav { grid-column: 2; grid-row: 1; margin: 0; border: 0; padding: 0; } .cabecera-roles-en-una-fila app-selector-de-organizacion { grid-column: 3; grid-row: 1; } }',
  ],
  template: `
    <header
      class="min-w-0 rounded-card border border-border bg-card px-4 py-2.5"
      data-slot="cabecera-admin-ultra"
      [class.cabecera-roles-en-una-fila]="fachada.tab() === 'roles' && !delegacion()"
    >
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
            [variant]="!delegacion() && fachada.tab() === seccion.id ? 'default' : 'ghost'"
            [attr.data-activa]="!delegacion() && fachada.tab() === seccion.id"
            [attr.aria-current]="!delegacion() && fachada.tab() === seccion.id ? 'page' : null"
            [attr.data-seccion]="seccion.id"
            (click)="delegacion.set(false); fachada.abrirSeccion(seccion.id)"
          >
            <fin-icon [name]="seccion.icon" />
            {{ i18n.t(seccion.labelKey) }}
          </button>
        }
        @if (superadmin()) {
          <button
            hlmBtn
            size="sm"
            type="button"
            [variant]="delegacion() ? 'default' : 'ghost'"
            [attr.aria-current]="delegacion() ? 'page' : null"
            (click)="delegacion.set(true)"
          >
            <fin-icon name="shield" /> Delegación
          </button>
        }
      </nav>
    </header>
    @if (delegacion() && superadmin()) {
      <div class="min-h-0 overflow-y-auto">
        <app-administracion-de-organizacion [plataforma]="true" />
      </div>
    } @else if (fachada.tab() === 'users') {
      <app-admin-usuarios-ultra [compacto]="compacto()" />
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
        <app-seccion-de-admin [ultrawide]="true" [compacto]="compacto()" />
      </div>
    }
  `,
})
export class AdminUltraComponent {
  readonly compacto = input(false);
  protected readonly delegacion = signal(false);
  protected readonly superadmin = signal(false);
  constructor() {
    inject(SessionApi)
      .session()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (session) => this.superadmin.set(session.isSuperAdmin === true),
        error: () => this.superadmin.set(false),
      });
  }
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
}
