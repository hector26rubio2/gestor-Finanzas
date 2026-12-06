import { Component, effect, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../admin-fachada';
import { AdminLabels } from '../admin-labels';
import { AdminStore } from '../admin.store';
import { BarraDeUsuariosComponent } from '../partes/barra-de-usuarios';
import { FichaUsuarioComponent } from '../partes/ficha-usuario';
import { SeccionDeAdminComponent } from '../partes/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../partes/selector-de-organizacion';
import { TablaDeUsuariosComponent } from '../partes/tabla-de-usuarios';

@Component({
  selector: 'app-admin-ultra',
  imports: [
    BarraDeUsuariosComponent,
    FichaUsuarioComponent,
    IconComponent,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
    TablaDeUsuariosComponent,
  ],
  host: {
    class: 'grid min-w-0 grid-cols-[13rem_minmax(0,1fr)] items-start gap-4',
    'data-slot': 'admin-ultra',
    'data-page': 'admin',
  },
  template: `
    <aside class="sticky top-4 flex min-w-0 flex-col gap-4" data-slot="riel-de-admin">
      <div data-tour="admin-titulo">
        <h1 class="font-display text-xl font-semibold tracking-tight">{{ i18n.t('admin.title') }}</h1>
        <p class="text-xs text-muted-foreground">{{ i18n.t('admin.subtitle') }}</p>
      </div>
      <app-selector-de-organizacion />
      <nav class="flex flex-col gap-1" [attr.aria-label]="i18n.t('admin.title')">
        @for (seccion of fachada.secciones(); track seccion.id) {
          <button
            type="button"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-start text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-[activa=true]:bg-primary data-[activa=true]:text-primary-foreground"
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
    </aside>
    @if (store.tab() === 'users') {
      <div
        class="grid min-w-0 grid-cols-[minmax(0,1fr)_22rem_22rem] items-start gap-4"
        data-slot="consola-ultra-de-usuarios"
      >
        <div class="flex min-w-0 flex-col gap-3">
          <app-barra-de-usuarios />
          <app-tabla-de-usuarios />
        </div>
        <section
          class="rounded-xl border border-border bg-card p-4"
          [attr.aria-label]="i18n.t('admin.ficha.title')"
          data-slot="ficha-del-usuario"
        >
          @if (fachada.usuario(); as usuario) {
            <app-ficha-usuario [usuario]="usuario" [secciones]="['datos', 'rol']" [cabecera]="true" />
          } @else {
            <p class="p-6 text-center text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
          }
        </section>
        <section
          class="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4"
          [attr.aria-label]="i18n.t('admin.ficha.permissions')"
          data-slot="permisos-y-auditoria"
        >
          @if (fachada.usuario(); as usuario) {
            <app-ficha-usuario [usuario]="usuario" [secciones]="['permisos']" />
            <section class="flex flex-col gap-2" data-slot="actividad-del-usuario">
              <h3 class="text-sm font-semibold">{{ i18n.t('admin.ficha.activity') }}</h3>
              <ul class="flex flex-col gap-1.5 text-sm">
                @for (evento of fachada.actividad(); track evento.id) {
                  <li class="flex items-baseline justify-between gap-3 border-b border-border pb-1.5 last:border-b-0">
                    <span class="min-w-0 truncate">{{ evento.action }} · {{ evento.entityType }}</span>
                    <time class="shrink-0 text-xs text-muted-foreground">{{ labels.dateTime(evento.createdAt) }}</time>
                  </li>
                } @empty {
                  <li class="text-xs text-muted-foreground">{{ i18n.t('admin.ficha.noActivity') }}</li>
                }
              </ul>
            </section>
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
export class AdminUltraComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly store = inject(AdminStore);
  protected readonly i18n = inject(I18nService);
  protected readonly labels = inject(AdminLabels);

  constructor() {
    effect(() => void this.fachada.cargarActividad(this.fachada.usuarioId()));
  }
}
