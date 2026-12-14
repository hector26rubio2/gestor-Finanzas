import { Component, effect, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../../../admin.fachada';
import { BarraDeUsuariosComponent } from '../../../componentes/barra-de-usuarios/barra-de-usuarios';
import { FichaUsuarioComponent } from '../../../componentes/ficha-usuario/ficha-usuario';
import { SeccionDeAdminComponent } from '../../../componentes/seccion-de-admin/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../../../componentes/selector-de-organizacion/selector-de-organizacion';
import { TablaDeUsuariosComponent } from '../../../componentes/tabla-de-usuarios/tabla-de-usuarios';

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
    class: 'grid min-h-0 min-w-0 grid-cols-[13rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] items-stretch gap-4',
    'data-slot': 'admin-ultra',
    'data-page': 'admin',
    'data-columnas-fijas': '',
  },
  template: `
    <aside class="relative flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto" data-slot="riel-de-admin">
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
            [attr.data-activa]="fachada.tab() === seccion.id"
            [attr.aria-current]="fachada.tab() === seccion.id ? 'page' : null"
            [attr.data-seccion]="seccion.id"
            (click)="fachada.tab.set(seccion.id)"
          >
            <fin-icon [name]="seccion.icon" />
            {{ i18n.t(seccion.labelKey) }}
          </button>
        }
      </nav>
    </aside>
    @if (fachada.tab() === 'users') {
      <div
        class="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)_22rem_22rem] grid-rows-[minmax(0,1fr)] items-stretch gap-4"
        data-slot="consola-ultra-de-usuarios"
      >
        <div class="relative flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto">
          <app-barra-de-usuarios />
          <app-tabla-de-usuarios [conOrganizacion]="false" />
        </div>
        <section
          class="relative min-h-0 self-start overflow-y-auto rounded-xl border border-border bg-card p-4"
          [attr.aria-label]="i18n.t('admin.ficha.title')"
          data-slot="ficha-del-usuario"
        >
          @if (fachada.usuario(); as usuario) {
            <app-ficha-usuario [usuario]="usuario" />
          } @else {
            <p class="p-6 text-center text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
          }
        </section>
        <section
          class="relative flex min-h-0 min-w-0 flex-col gap-2 self-start overflow-y-auto rounded-xl border border-border bg-card p-4"
          [attr.aria-label]="i18n.t('admin.ficha.activity')"
          data-slot="actividad-del-usuario"
        >
          @if (fachada.usuario(); as usuario) {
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
          } @else {
            <p class="p-6 text-center text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
          }
        </section>
      </div>
    } @else {
      <div class="relative min-h-0 min-w-0 overflow-y-auto" data-slot="zona-de-seccion">
        <app-seccion-de-admin />
      </div>
    }
  `,
})
export class AdminUltraComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly labels = this.fachada.labels;

  constructor() {
    effect(() => void this.fachada.cargarActividad(this.fachada.usuarioId()));
  }
}
