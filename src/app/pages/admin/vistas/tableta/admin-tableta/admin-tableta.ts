import { Component, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { Pantalla } from '@ui/pantalla';
import { AdminFachada } from '../../../admin.fachada';
import { BarraDeUsuariosComponent } from '../../../componentes/barra-de-usuarios/barra-de-usuarios';
import { FichaUsuarioComponent } from '../../../componentes/ficha-usuario/ficha-usuario';
import { SeccionDeAdminComponent } from '../../../componentes/seccion-de-admin/seccion-de-admin';
import { NavegacionDeAdminComponent } from '../../../componentes/navegacion-de-admin/navegacion-de-admin';
import { UsuariosUltraComponent } from '../../../componentes/usuarios-ultra/usuarios-ultra';
import { TablaDeUsuariosComponent } from '../../../componentes/tabla-de-usuarios/tabla-de-usuarios';

@Component({
  selector: 'app-admin-tableta',
  imports: [
    BarraDeUsuariosComponent,
    FichaUsuarioComponent,
    HlmSheetImports,
    SeccionDeAdminComponent,
    NavegacionDeAdminComponent,
    UsuariosUltraComponent,
    TablaDeUsuariosComponent,
  ],
  host: {
    class: 'flex min-h-0 min-w-0 flex-1 flex-col [@media(max-height:560px)]:overflow-y-auto',
    'data-slot': 'admin-tableta',
    'data-page': 'admin',
  },
  template: `
    <div
      class="grid min-h-0 min-w-0 flex-1 gap-3.5"
      [class]="
        amplia()
          ? 'grid-cols-[13rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]'
          : 'grid-cols-1 grid-rows-[auto_minmax(0,1fr)] [@media(max-height:560px)]:grid-rows-[auto_26rem]'
      "
      [attr.data-orientacion]="orientacion()"
    >
      <app-navegacion-de-admin [columna]="amplia()" />
      <div class="flex min-h-0 min-w-0 flex-col">
        @if (fachada.tab() === 'users' && amplia()) {
          <app-admin-usuarios-ultra class="flex-1" [compacto]="true" />
        } @else if (fachada.tab() === 'users') {
          <section
            class="flex min-h-0 min-w-0 flex-1 flex-col gap-3 rounded-card bg-card p-4 shadow-card"
            data-slot="zona-de-lista-admin-tableta"
          >
            <h2 class="shrink-0 text-lg font-bold">{{ i18n.t('admin.users.title') }}</h2>
            <app-barra-de-usuarios class="shrink-0" />
            <app-tabla-de-usuarios [conOrganizacion]="false" />
          </section>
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
      [state]="!amplia() && fachada.tab() === 'users' && fachada.usuario() ? 'open' : 'closed'"
      (stateChanged)="$event === 'closed' && fachada.elegirUsuario(null)"
    >
      <hlm-sheet-content
        *hlmSheetPortal
        data-testid="gestion-usuario-tableta"
        class="w-full gap-0 p-0 data-[side=right]:inset-y-3! data-[side=right]:end-3! data-[side=right]:h-auto! data-[side=right]:w-[min(36rem,88vw)] data-[side=right]:rounded-2xl data-[side=right]:sm:max-w-none"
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
  protected readonly amplia = computed(() => this.orientacion() === 'horizontal' && this.pantalla.tamano() !== 'medio');
}
