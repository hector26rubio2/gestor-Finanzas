import { Component, OnInit, computed, effect, inject, untracked } from '@angular/core';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { sincronizarConLaUrl } from '@core/utils/url-state';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { Pantalla } from '@ui/pantalla';
import { AdminFachada } from './admin.fachada';

import { AdminStore } from './admin.store';
import { ADMIN_STORE_PROVIDERS } from './admin.providers';
import { AdminEscritorioComponent } from './vistas/escritorio/admin-escritorio/admin-escritorio';
import { AdminMovilComponent } from './vistas/movil/admin-movil/admin-movil';
import { AdminTabletaComponent } from './vistas/tableta/admin-tableta/admin-tableta';
import { AdminUltraComponent } from './vistas/ultra/admin-ultra/admin-ultra';
import { AdminSaveBarComponent } from './componentes/save-bar/admin-save-bar';

@Component({
  selector: 'app-admin',
  host: {
    '(window:beforeunload)': 'warnBeforeUnload($event)',
    class: 'min-w-0',
    '[class]': "fijaEnTableta() ? 'flex min-h-0! flex-col overflow-hidden' : 'block'",
    '[attr.data-page]': "pantalla.dispositivo() === 'tableta' ? 'admin' : null",
    '[attr.data-columnas-fijas]': "fijaEnTableta() ? '' : null",
    '[attr.data-flujo-admin-tableta]': "pantalla.dispositivo() === 'tableta' && !fijaEnTableta() ? 'pagina' : null",
  },
  imports: [
    AdminEscritorioComponent,
    AdminMovilComponent,
    AdminSaveBarComponent,
    AdminTabletaComponent,
    AdminUltraComponent,
    ConfirmDialogComponent,
  ],
  providers: [ADMIN_STORE_PROVIDERS],
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <app-admin-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <app-admin-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <app-admin-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-admin-ultra />
        }
      }
    }
    <app-admin-save-bar
      class="mt-4 min-[1280px]:mt-0"
      [class]="pantalla.dispositivo() === 'tableta' ? 'mt-0! shrink-0' : ''"
    />
    <fin-confirm-dialog
      [open]="!!fachada.leaving()"
      [title]="i18n.t('admin.leave.title')"
      [description]="i18n.t('admin.leave.detail')"
      [confirmLabel]="i18n.t('admin.leave.confirm')"
      [cancelLabel]="i18n.t('admin.leave.stay')"
      (confirmed)="fachada.resolverSalida(true)"
      (dismissed)="fachada.resolverSalida(false)"
    />
  `,
})
export class AdminComponent implements OnInit {
  protected readonly pantalla = inject(Pantalla);
  protected readonly fachada = inject(AdminFachada);
  protected readonly store = inject(AdminStore);
  protected readonly fijaEnTableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  protected readonly i18n = inject(I18nService);

  constructor() {
    sincronizarConLaUrl('tab', this.store.tab, 'summary', (value) =>
      this.fachada.secciones().some((tab) => tab.id === value),
    );
    effect(() => {
      const organizationId = this.fachada.organizacionActual()?.id;
      const tab = this.store.tab();
      const secciones = this.fachada.secciones();
      const inicioMovil =
        this.pantalla.dispositivo() === 'movil' && tab === 'summary' && !this.fachada.seccionAbierta();
      if (!inicioMovil && !secciones.some((seccion) => seccion.id === tab)) {
        const destino = secciones[0]?.id ?? 'summary';
        if (destino !== tab) this.store.tab.set(destino);
        return;
      }
      if (organizationId)
        untracked(() => {
          if (tab === 'roles') void this.store.cargarRoles(this.store.rolesPage());
          else void this.store.cargarRolesDe(organizationId);
          this.store.auditoria.cambiarAmbito(organizationId);
        });
      if (this.store.tab() !== 'summary') untracked(() => this.fachada.seccionAbierta.set(true));
    });
  }

  actualizacionBloqueada(): boolean {
    return this.store.loading() || this.store.dirty();
  }

  actualizarPanel(): Promise<void> {
    return this.store.actualizarPanel();
  }

  ngOnInit(): void {
    void this.store.cargar();
  }

  puedeSalir(): boolean | Promise<boolean> {
    return this.fachada.permite(P.administracion.ver) ? this.fachada.puedeSalir() : true;
  }

  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.store.dirty()) event.preventDefault();
  }
}
