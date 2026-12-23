import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { Pantalla } from '@ui/pantalla';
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
    BarraDeUsuariosComponent,
    FichaUsuarioComponent,
    HlmSheetImports,
    SeccionDeAdminComponent,
    SelectorDeOrganizacionComponent,
    TablaDeUsuariosComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'admin-tableta', 'data-page': 'admin' },
  template: `
    <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-3" [attr.data-orientacion]="orientacion()">
      <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <header class="min-w-0 shrink-0 rounded-card border border-border bg-card px-3 py-2.5" data-tour="admin-titulo">
          <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-center gap-x-3">
            <div class="min-w-0">
              <h1 class="font-display text-xl leading-tight font-semibold tracking-tight">
                {{ i18n.t('admin.title') }}
              </h1>
              <p class="text-xs text-muted-foreground">{{ i18n.t(fachada.etiquetaActual()) }}</p>
            </div>
            @if (fachada.organizationOptions().length || (!fachada.esSuperadmin() && organizacionDeSesion())) {
              <app-selector-de-organizacion
                class="col-start-2 w-full max-w-[30rem] justify-self-end text-end"
                [tableta]="true"
              />
            }
          </div>
          <app-admin-tableta-navegacion class="mt-2 border-t border-border pt-2" />
        </header>
        @if (fachada.tab() === 'users') {
          <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-2" data-slot="zona-de-lista-admin-tableta">
            <app-barra-de-usuarios class="shrink-0" [tableta]="true" />
            <app-tabla-de-usuarios [conOrganizacion]="false" [conActividad]="false" [tableta]="true" />
          </div>
        } @else {
          <section
            tabindex="0"
            class="min-h-0 min-w-0 flex-1 p-px focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            [class]="
              fachada.tab() === 'summary' || fachada.tab() === 'invitations' ? 'overflow-y-auto overscroll-contain' : ''
            "
            data-slot="cuerpo-de-seccion-admin-tableta"
            [attr.data-tablas-fijas]="fachada.tab() !== 'summary' ? '' : null"
            [attr.aria-label]="i18n.t(fachada.etiquetaActual())"
          >
            <app-seccion-de-admin [tableta]="true" />
          </section>
        }
      </div>
    </div>
    <hlm-sheet
      side="right"
      [state]="fachada.tab() === 'users' && fachada.usuario() ? 'open' : 'closed'"
      (stateChanged)="$event === 'closed' && fachada.elegirUsuario(null)"
    >
      <hlm-sheet-content
        *hlmSheetPortal
        data-testid="gestion-usuario-tableta"
        class="w-full gap-0 p-0 data-[side=right]:w-[min(36rem,88vw)] data-[side=right]:sm:max-w-none"
      >
        @if (fachada.usuario(); as usuario) {
          <hlm-sheet-header class="shrink-0 border-b border-border pe-14">
            <h2 hlmSheetTitle class="[overflow-wrap:anywhere]">{{ usuario.displayName }}</h2>
            <p hlmSheetDescription>{{ i18n.t('admin.ficha.title') }}</p>
          </hlm-sheet-header>
          <div class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
            <app-ficha-usuario [usuario]="usuario" [ultrawide]="true" />
          </div>
        }
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class AdminTabletaComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly organizacionDeSesion = inject(AppStore).organization;
}
