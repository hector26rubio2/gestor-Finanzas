import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../admin-fachada';
import { AdminStore } from '../admin.store';
import { ChipsDeMiembrosComponent } from '../partes/chips-de-miembros';
import { FichaUsuarioComponent } from '../partes/ficha-usuario';
import { ListaDeMiembrosComponent } from '../partes/lista-de-miembros';
import { SeccionDeAdminComponent } from '../partes/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../partes/selector-de-organizacion';

@Component({
  selector: 'app-admin-tableta',
  imports: [
    ChipsDeMiembrosComponent,
    FichaUsuarioComponent,
    IconComponent,
    ListaDeMiembrosComponent,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'admin-tableta', 'data-page': 'admin' },
  template: `
    <header class="flex flex-wrap items-end justify-between gap-4" data-tour="admin-titulo">
      <div class="min-w-0">
        <h1 class="font-display text-2xl font-semibold tracking-tight">{{ i18n.t('admin.title') }}</h1>
        <p class="text-sm text-muted-foreground">{{ i18n.t(fachada.etiquetaActual()) }}</p>
      </div>
      <app-selector-de-organizacion class="w-72 max-w-full" />
    </header>
    <nav
      class="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1.5"
      [attr.aria-label]="i18n.t('admin.title')"
      data-slot="riel-de-secciones"
    >
      @for (seccion of fachada.secciones(); track seccion.id) {
        <button
          type="button"
          class="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-[activa=true]:bg-primary data-[activa=true]:text-primary-foreground"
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
      <div class="grid min-w-0 grid-cols-[minmax(18rem,2fr)_3fr] items-start gap-4" data-slot="usuarios-dos-paneles">
        <section class="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3">
          <app-chips-de-miembros />
          <app-lista-de-miembros />
        </section>
        <section class="min-w-0 rounded-2xl border border-border bg-card p-4" data-slot="detalle-de-miembro">
          @if (fachada.usuario(); as usuario) {
            <app-ficha-usuario [usuario]="usuario" [cabecera]="true" />
          } @else {
            <p class="p-6 text-center text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
          }
        </section>
      </div>
    } @else {
      <app-seccion-de-admin />
    }
  `,
})
export class AdminTabletaComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly store = inject(AdminStore);
  protected readonly i18n = inject(I18nService);
}
