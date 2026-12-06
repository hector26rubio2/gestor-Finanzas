import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../admin-fachada';
import { AdminStore } from '../admin.store';
import { BarraDeUsuariosComponent } from '../partes/barra-de-usuarios';
import { PanelDeFichaComponent } from '../partes/panel-de-ficha';
import { SeccionDeAdminComponent } from '../partes/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../partes/selector-de-organizacion';
import { TablaDeUsuariosComponent } from '../partes/tabla-de-usuarios';

@Component({
  selector: 'app-admin-escritorio',
  imports: [
    BarraDeUsuariosComponent,
    IconComponent,
    PanelDeFichaComponent,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
    TablaDeUsuariosComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'admin-escritorio', 'data-page': 'admin' },
  template: `
    <header class="flex items-end justify-between gap-6" data-tour="admin-titulo">
      <div class="min-w-0">
        <h1 class="font-display text-2xl font-semibold tracking-tight">{{ i18n.t('admin.title') }}</h1>
        <p class="text-sm text-muted-foreground">
          {{ i18n.t(fachada.etiquetaActual()) }} · {{ i18n.t('admin.subtitle') }}
        </p>
      </div>
      <app-selector-de-organizacion class="w-80" />
    </header>
    <nav
      class="flex gap-1 border-b border-border"
      [attr.aria-label]="i18n.t('admin.title')"
      data-slot="pestanas-de-admin"
    >
      @for (seccion of fachada.secciones(); track seccion.id) {
        <button
          type="button"
          class="-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 border-transparent px-4 text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-[activa=true]:border-primary data-[activa=true]:text-foreground"
          [attr.data-activa]="store.tab() === seccion.id"
          [attr.aria-current]="store.tab() === seccion.id ? 'page' : null"
          [attr.data-tour]="seccion.id === 'users' ? 'admin-usuarios' : null"
          (click)="store.tab.set(seccion.id)"
        >
          <fin-icon [name]="seccion.icon" />
          {{ i18n.t(seccion.labelKey) }}
        </button>
      }
    </nav>
    @if (store.tab() === 'users') {
      <app-barra-de-usuarios />
      <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_24rem] items-start gap-4" data-slot="consola-de-usuarios">
        <app-tabla-de-usuarios />
        <app-panel-de-ficha class="sticky top-4" />
      </div>
    } @else {
      <app-seccion-de-admin />
    }
  `,
})
export class AdminEscritorioComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly store = inject(AdminStore);
  protected readonly i18n = inject(I18nService);
}
