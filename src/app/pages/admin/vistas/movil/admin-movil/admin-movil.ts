import { Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { EmptyStateComponent } from '@ui/empty-state';
import { HlmButton } from '@spartan-ng/helm/button';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented';
import { AdminBarraMovilComponent } from '../../../componentes/panel/admin-barra-movil';
import { AdminFachada } from '../../../admin.fachada';
import { ChipsDeMiembrosComponent } from '../../../componentes/chips-de-miembros/chips-de-miembros';
import { FichaUsuarioComponent } from '../../../componentes/ficha-usuario/ficha-usuario';
import { FilaDeMiembroComponent } from '../../../componentes/fila-de-miembro/fila-de-miembro';
import { ListaDeMiembrosComponent } from '../../../componentes/lista-de-miembros/lista-de-miembros';
import { SeccionDeAdminComponent } from '../../../componentes/seccion-de-admin/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../../../componentes/selector-de-organizacion/selector-de-organizacion';

const MIEMBROS_EN_INICIO = 5;
const SECCIONES_DIRECTAS: readonly string[] = ['users', 'roles'];
const ETIQUETAS_CORTAS: Readonly<Record<string, string>> = {
  users: 'admin.tabs.users',
  roles: 'admin.users.column.roles',
};

@Component({
  selector: 'app-admin-movil',
  imports: [
    AdminBarraMovilComponent,
    ChipsDeMiembrosComponent,
    HlmButton,
    SearchFieldComponent,
    SegmentedComponent,
    EmptyStateComponent,
    FichaUsuarioComponent,
    FilaDeMiembroComponent,
    HojaComponent,
    IconComponent,
    ListaDeMiembrosComponent,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'admin-movil', 'data-page': 'admin' },
  template: `
    <app-selector-de-organizacion class="rounded-card bg-card p-3 shadow-card" [conMiembros]="true" />
    @if (opcionesDeSegmento().length > 1) {
      <fin-segmented
        [anchoCompleto]="true"
        data-slot="segmentos-de-admin"
        [value]="segmento()"
        [options]="opcionesDeSegmento()"
        [ariaLabel]="i18n.t('admin.title')"
        (valueChange)="cambiarSegmento($event)"
      />
    }
    @if (fachada.seccionAbierta() && segmento() === 'mas') {
      <header class="-ms-2 flex items-center gap-1" data-slot="cabecera-de-seccion">
        <button
          type="button"
          class="grid size-11 place-items-center rounded-full hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
          [attr.aria-label]="i18n.t('admin.back')"
          (click)="fachada.volverAlInicio()"
        >
          <fin-icon name="previous" />
        </button>
        <h1 class="min-w-0 truncate text-lg font-bold">{{ i18n.t(fachada.etiquetaActual()) }}</h1>
      </header>
    } @else {
      <h1 class="sr-only">{{ i18n.t('admin.title') }}</h1>
    }
    @if (!fachada.seccionAbierta()) {
      <nav [attr.aria-label]="i18n.t('admin.title')" data-slot="secciones-de-admin">
        <ul class="overflow-hidden rounded-card bg-card shadow-card">
          @for (seccion of fachada.secciones(); track seccion.id) {
            <li class="border-b border-border last:border-b-0">
              <button
                type="button"
                class="flex min-h-14 w-full items-center gap-3 px-4 text-start font-semibold hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                [attr.data-seccion]="seccion.id"
                (click)="fachada.abrirSeccion(seccion.id)"
              >
                <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                  <fin-icon [name]="seccion.icon" />
                </span>
                <span class="min-w-0 flex-1 truncate">{{ i18n.t(seccion.labelKey) }}</span>
                <fin-icon name="next" class="text-muted-foreground" />
              </button>
            </li>
          }
        </ul>
      </nav>
      @if (conUsuarios()) {
        <section class="flex flex-col gap-1" data-slot="miembros-resumen">
          <header class="flex items-center justify-between gap-3 px-1">
            <h2 class="text-base font-bold">{{ i18n.t('admin.overview.members') }}</h2>
            <button
              type="button"
              data-slot="miembros-ver-todos"
              class="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              (click)="fachada.abrirSeccion('users')"
            >
              {{ i18n.t('admin.overview.viewAll') }}
              <fin-icon name="next" />
            </button>
          </header>
          <ul class="overflow-hidden rounded-card bg-card px-1 shadow-card">
            @for (usuario of primeros(); track usuario.id) {
              <li class="border-b border-border last:border-b-0">
                <app-fila-de-miembro
                  [usuario]="usuario"
                  [abrible]="fachada.puedeAbrirUsuario()"
                  [movil]="true"
                  (elegido)="fachada.elegirUsuario($event)"
                />
              </li>
            } @empty {
              @if (!fachada.loading()) {
                <li data-slot="miembros-vacio">
                  <fin-empty icon="people" [title]="i18n.t('admin.overview.membersEmpty')" detail="" />
                </li>
              }
            }
          </ul>
        </section>
      }
    } @else {
      @if (fachada.tab() === 'users') {
        <app-admin-barra-movil [activos]="filtrosActivos()" (abrirFiltros)="hojaDeFiltros.set(true)">
          <fin-search-field
            class="min-w-0 flex-1"
            [placeholder]="i18n.t('admin.users.searchPlaceholder')"
            [value]="fachada.busqueda()"
            (valueChange)="fachada.buscar($event)"
          />
        </app-admin-barra-movil>
        <fin-hoja [(abierta)]="hojaDeFiltros" [titulo]="i18n.t('admin.filters.sheetTitle')">
          <app-chips-de-miembros [envolver]="true" />
          <div hojaPie class="grid gap-2" [class.grid-cols-2]="fachada.hayFiltros()">
            @if (fachada.hayFiltros()) {
              <button
                hlmBtn
                variant="secondary"
                type="button"
                class="min-h-12 rounded-xl font-semibold"
                (click)="fachada.limpiarFiltros()"
              >
                {{ i18n.t('admin.users.clearFilters') }}
              </button>
            }
            <button hlmBtn type="button" class="min-h-12 rounded-xl font-semibold" (click)="hojaDeFiltros.set(false)">
              {{ i18n.t('admin.filters.done') }}
            </button>
          </div>
        </fin-hoja>
        <app-lista-de-miembros [movil]="true" [conBuscador]="false" />
      } @else {
        <app-seccion-de-admin [movil]="true" />
      }
    }
    <fin-hoja
      [abierta]="!!fachada.usuario()"
      (abiertaChange)="!$event && fachada.elegirUsuario(null)"
      [titulo]="fachada.usuario()?.displayName ?? ''"
      [subtitulo]="fachada.usuario()?.email ?? ''"
    >
      @if (fachada.usuario(); as usuario) {
        <app-ficha-usuario [usuario]="usuario" [movil]="true" />
      }
      <button
        hojaPie
        hlmBtn
        type="button"
        class="min-h-12 w-full rounded-xl font-semibold"
        (click)="fachada.elegirUsuario(null)"
      >
        {{ i18n.t('admin.filters.done') }}
      </button>
    </fin-hoja>
  `,
})
export class AdminMovilComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly hojaDeFiltros = signal(false);
  protected readonly filtrosActivos = computed(
    () => (this.fachada.filtroRol() ? 1 : 0) + (this.fachada.filtroEstado() !== 'todos' ? 1 : 0),
  );
  protected readonly opcionesDeSegmento = computed(() => [
    ...this.fachada
      .secciones()
      .filter((seccion) => SECCIONES_DIRECTAS.includes(seccion.id))
      .map((seccion) => ({ value: seccion.id as string, label: this.i18n.t(ETIQUETAS_CORTAS[seccion.id]) })),
    { value: 'mas', label: this.i18n.t('shell.more') },
  ]);
  protected readonly segmento = computed(() => {
    const tab = this.fachada.tab();
    return this.fachada.seccionAbierta() && SECCIONES_DIRECTAS.includes(tab) ? tab : 'mas';
  });
  protected readonly primeros = computed(() => this.fachada.miembros().slice(0, MIEMBROS_EN_INICIO));
  protected readonly conUsuarios = computed(() => this.fachada.secciones().some((seccion) => seccion.id === 'users'));

  protected cambiarSegmento(valor: string): void {
    if (valor === 'users' || valor === 'roles') this.fachada.abrirSeccion(valor);
    else this.fachada.volverAlInicio();
  }
}
