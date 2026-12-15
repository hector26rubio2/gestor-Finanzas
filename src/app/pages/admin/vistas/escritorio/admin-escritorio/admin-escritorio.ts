import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';
import { AdminFachada } from '../../../admin.fachada';
import { BarraDeUsuariosComponent } from '../../../componentes/barra-de-usuarios/barra-de-usuarios';
import { PanelDeFichaComponent } from '../../../componentes/panel-de-ficha/panel-de-ficha';
import { SeccionDeAdminComponent } from '../../../componentes/seccion-de-admin/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../../../componentes/selector-de-organizacion/selector-de-organizacion';
import { TablaDeUsuariosComponent } from '../../../componentes/tabla-de-usuarios/tabla-de-usuarios';

@Component({
  selector: 'app-admin-escritorio',
  imports: [
    BarraDeUsuariosComponent,
    TiraDePestanasDirective,
    IconComponent,
    PanelDeFichaComponent,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
    TablaDeUsuariosComponent,
  ],
  host: {
    class: 'flex min-h-0 min-w-0 flex-col gap-4',
    'data-slot': 'admin-escritorio',
    'data-page': 'admin',
    'data-columnas-fijas': '',
  },
  template: `
    <header class="flex flex-none items-end justify-between gap-6" data-tour="admin-titulo">
      <div class="min-w-0">
        <h1 class="max-[599.98px]:sr-only font-display text-2xl font-semibold tracking-tight">
          {{ i18n.t('admin.title') }}
        </h1>
        <p class="text-sm text-muted-foreground">
          {{ i18n.t(fachada.etiquetaActual()) }} · {{ i18n.t('admin.subtitle') }}
        </p>
      </div>
      <app-selector-de-organizacion class="w-[clamp(16rem,22vw,20rem)]" />
    </header>
    <nav
      finTiraDePestanas
      class="no-scrollbar flex flex-none gap-1 overflow-x-auto"
      [attr.aria-label]="i18n.t('admin.title')"
      data-slot="pestanas-de-admin"
    >
      @for (seccion of fachada.secciones(); track seccion.id) {
        <button
          type="button"
          class="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring data-[active=true]:bg-accent data-[active=true]:text-foreground"
          [attr.data-active]="fachada.tab() === seccion.id"
          [attr.aria-current]="fachada.tab() === seccion.id ? 'page' : null"
          [attr.data-seccion]="seccion.id"
          (click)="fachada.tab.set(seccion.id)"
        >
          <fin-icon [name]="seccion.icon" />
          {{ i18n.t(seccion.labelKey) }}
        </button>
      }
    </nav>
    @if (fachada.tab() === 'users') {
      <app-barra-de-usuarios class="flex-none" />
      <div
        class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_clamp(18rem,25vw,24rem)] grid-rows-[minmax(0,1fr)] items-stretch gap-4"
        data-slot="consola-de-usuarios"
      >
        <div class="relative min-h-0 min-w-0 overflow-y-auto" data-slot="zona-tabla">
          <app-tabla-de-usuarios [conOrganizacion]="false" />
        </div>
        <app-panel-de-ficha class="relative min-h-0 overflow-y-auto" />
      </div>
    } @else {
      <div class="relative min-h-0 min-w-0 flex-1 overflow-y-auto" data-slot="zona-de-seccion">
        <app-seccion-de-admin />
      </div>
    }
  `,
})
export class AdminEscritorioComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
}
