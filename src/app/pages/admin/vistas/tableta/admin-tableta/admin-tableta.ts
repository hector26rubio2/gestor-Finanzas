import { Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminFachada } from '../../../admin.fachada';
import { BarraDeUsuariosComponent } from '../../../componentes/barra-de-usuarios/barra-de-usuarios';
import { FichaUsuarioComponent } from '../../../componentes/ficha-usuario/ficha-usuario';
import { SeccionDeAdminComponent } from '../../../componentes/seccion-de-admin/seccion-de-admin';
import { SelectorDeOrganizacionComponent } from '../../../componentes/selector-de-organizacion/selector-de-organizacion';
import { TablaDeUsuariosComponent } from '../../../componentes/tabla-de-usuarios/tabla-de-usuarios';
import { AdminTabletaNavegacionComponent } from '../admin-tableta-navegacion/admin-tableta-navegacion';

@Component({
  selector: 'app-admin-tableta',
  imports: [
    AdminTabletaNavegacionComponent,
    AvatarInicialesComponent,
    BarraDeUsuariosComponent,
    FichaUsuarioComponent,
    FormsModule,
    HlmButton,
    IconComponent,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
    TablaDeUsuariosComponent,
    UiSelectComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'admin-tableta', 'data-page': 'admin' },
  template: `
    <div
      class="grid min-w-0 items-start gap-5"
      [class]="
        horizontal()
          ? 'grid-cols-[4.5rem_minmax(0,1fr)] min-[1180px]:grid-cols-[13rem_minmax(0,1fr)]'
          : 'grid-cols-[minmax(0,1fr)]'
      "
      [attr.data-orientacion]="orientacion()"
    >
      @if (horizontal()) {
        <aside class="sticky top-4 rounded-card bg-card p-2 shadow-card">
          <app-admin-tableta-navegacion />
        </aside>
      }
      <div class="flex min-w-0 flex-col gap-4">
        <header class="flex flex-wrap items-end justify-between gap-4" data-tour="admin-titulo">
          <div class="min-w-0">
            <h1 class="sr-only">{{ i18n.t('admin.title') }}: {{ i18n.t(fachada.etiquetaActual()) }}</h1>
            <h2 class="text-2xl font-bold" aria-hidden="true">{{ i18n.t(fachada.etiquetaActual()) }}</h2>
            <p class="text-sm text-muted-foreground">{{ i18n.t('admin.subtitle') }}</p>
          </div>
          <div class="flex min-w-0 flex-wrap items-end gap-3">
            @if (!horizontal()) {
              <fin-select
                class="w-56"
                data-slot="menu-de-secciones"
                [options]="opcionesDeSeccion()"
                [ngModel]="fachada.tab()"
                (ngModelChange)="fachada.tab.set($event)"
                [ariaLabel]="i18n.t('admin.title')"
              />
            }
            <app-selector-de-organizacion class="w-full min-[840px]:w-64" />
          </div>
        </header>
        @if (fachada.tab() === 'users') {
          <app-barra-de-usuarios />
          @if (horizontal()) {
            <div
              class="grid min-w-0 grid-cols-1 min-[1024px]:grid-cols-[minmax(0,1fr)_clamp(16rem,26vw,20rem)] items-start gap-4"
              data-slot="consola-de-usuarios"
            >
              <app-tabla-de-usuarios [conOrganizacion]="false" [conActividad]="false" />
              <section
                class="sticky top-4 grid min-w-0 gap-4 rounded-card bg-card p-5 shadow-card"
                role="complementary"
                data-slot="ficha-persistente"
                [attr.aria-label]="i18n.t('admin.ficha.title')"
              >
                @if (fachada.usuario(); as usuario) {
                  <header class="flex items-center gap-3" data-slot="cabecera-de-ficha">
                    <fin-avatar [nombre]="usuario.displayName" tamano="md" />
                    <h2 class="min-w-0 text-lg font-bold break-words">{{ usuario.displayName }}</h2>
                  </header>
                  <app-ficha-usuario [usuario]="usuario" />
                } @else {
                  <p class="p-6 text-center text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
                }
              </section>
            </div>
          } @else {
            <app-tabla-de-usuarios [conOrganizacion]="false" [conActividad]="false" />
          }
        } @else {
          <app-seccion-de-admin />
        }
      </div>
    </div>
    @if (!horizontal() && fachada.tab() === 'users' && fachada.usuario(); as usuario) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="fachada.elegirUsuario(null)"
      ></div>
      <section
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 flex w-[420px] max-w-full flex-col gap-4 overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="i18n.t('admin.ficha.title')"
        (keydown.escape)="fachada.elegirUsuario(null)"
      >
        <header class="flex items-center gap-3">
          <fin-avatar [nombre]="usuario.displayName" tamano="md" />
          <div class="grid min-w-0 flex-1">
            <h2 class="text-lg font-bold break-words">{{ usuario.displayName }}</h2>
          </div>
          <button
            hlmBtn
            variant="ghost"
            size="icon-sm"
            type="button"
            class="size-11"
            [attr.aria-label]="i18n.t('overlay.close')"
            (click)="fachada.elegirUsuario(null)"
          >
            <fin-icon name="close" />
          </button>
        </header>
        <app-ficha-usuario [usuario]="usuario" />
      </section>
    }
  `,
})
export class AdminTabletaComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly opcionesDeSeccion = computed<readonly UiOption[]>(() =>
    this.fachada.secciones().map((seccion) => ({ value: seccion.id, label: this.i18n.t(seccion.labelKey) })),
  );

  constructor() {
    effect(() => {
      if (this.panel()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
  }
}
