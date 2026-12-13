import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { SearchFieldComponent } from '@ui/search-field';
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
    AvatarInicialesComponent,
    ChipsDeMiembrosComponent,
    FichaUsuarioComponent,
    HlmButton,
    HojaComponent,
    IconComponent,
    ListaDeMiembrosComponent,
    SearchFieldComponent,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'admin-tableta', 'data-page': 'admin' },
  template: `
    <h1 class="sr-only" data-tour="admin-titulo">
      {{ i18n.t('admin.title') }}: {{ i18n.t(fachada.etiquetaActual()) }}
    </h1>
    <app-selector-de-organizacion [compacto]="true" />
    <nav
      class="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1"
      [attr.aria-label]="i18n.t('admin.title')"
      data-slot="riel-de-secciones"
    >
      @for (seccion of fachada.secciones(); track seccion.id) {
        <button
          type="button"
          class="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[activa=true]:border-primary data-[activa=true]:bg-accent data-[activa=true]:text-primary"
          [attr.data-activa]="store.tab() === seccion.id"
          [attr.aria-current]="store.tab() === seccion.id ? 'page' : null"
          [attr.data-seccion]="seccion.id"
          (click)="store.tab.set(seccion.id)"
        >
          <fin-icon [name]="seccion.icon" />
          {{ i18n.t(seccion.labelKey) }}
        </button>
      }
    </nav>
    @if (store.tab() === 'users') {
      @if (horizontal()) {
        <div class="grid min-w-0 grid-cols-[5fr_6fr] items-start gap-5" data-slot="usuarios-dos-paneles">
          <section class="flex min-w-0 flex-col gap-3 rounded-card bg-card p-4 shadow-card">
            <app-chips-de-miembros />
            <app-lista-de-miembros />
          </section>
          <section class="min-w-0 rounded-card bg-card p-5 shadow-card" data-slot="detalle-de-miembro">
            @if (fachada.usuario(); as usuario) {
              <header class="mb-4 flex items-center gap-3" data-slot="cabecera-de-ficha">
                <fin-avatar [nombre]="usuario.displayName" tamano="md" />
                <h2 class="min-w-0 truncate text-lg font-bold">{{ usuario.displayName }}</h2>
              </header>
              <app-ficha-usuario [usuario]="usuario" />
            } @else {
              <p class="p-6 text-center text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
            }
          </section>
        </div>
      } @else {
        <div class="flex min-w-0 flex-col gap-3" data-slot="usuarios-lista">
          <fin-search-field
            [placeholder]="i18n.t('admin.users.searchPlaceholder')"
            [value]="fachada.busqueda()"
            (valueChange)="fachada.buscar($event)"
          />
          <app-chips-de-miembros />
          <app-lista-de-miembros [movil]="true" [conBuscador]="false" />
        </div>
        <fin-hoja
          [abierta]="!!fachada.usuario()"
          (abiertaChange)="!$event && fachada.elegirUsuario(null)"
          [titulo]="fachada.usuario()?.displayName ?? ''"
          [subtitulo]="fachada.usuario()?.email ?? ''"
        >
          @if (fachada.usuario(); as usuario) {
            <app-ficha-usuario [usuario]="usuario" [movil]="true" />
          }
          <button hojaPie hlmBtn type="button" class="min-h-11 w-full" (click)="fachada.elegirUsuario(null)">
            {{ i18n.t('admin.filters.done') }}
          </button>
        </fin-hoja>
      }
    } @else {
      <app-seccion-de-admin />
    }
  `,
})
export class AdminTabletaComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly store = inject(AdminStore);
  protected readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  protected readonly horizontal = computed(() => this.pantalla.tamano() !== 'medio');
}
