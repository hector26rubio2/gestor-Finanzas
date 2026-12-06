import { Component, OnInit, effect, inject, untracked } from '@angular/core';
import { I18nService } from '@core/i18n';
import { sincronizarConLaUrl } from '@core/routing/url-state';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { Pantalla } from '@ui/pantalla';
import { AdminFachada } from './admin-fachada';
import { ADMIN_TAB_IDS } from './admin-tabs';
import { AdminStore } from './admin.store';
import { ADMIN_STORE_PROVIDERS } from './admin.providers';
import { AdminEscritorioComponent } from './dispositivos/admin-escritorio';
import { AdminMovilComponent } from './dispositivos/admin-movil';
import { AdminTabletaComponent } from './dispositivos/admin-tableta';
import { AdminUltraComponent } from './dispositivos/admin-ultra';
import { AdminSaveBarComponent } from './save-bar/admin-save-bar';

@Component({
  selector: 'app-admin',
  host: { '(window:beforeunload)': 'warnBeforeUnload($event)', class: 'block min-w-0' },
  imports: [
    AdminEscritorioComponent,
    AdminMovilComponent,
    AdminSaveBarComponent,
    AdminTabletaComponent,
    AdminUltraComponent,
    ConfirmDialogComponent,
  ],
  providers: [ADMIN_STORE_PROVIDERS, AdminFachada],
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
    <app-admin-save-bar class="mt-4" />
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
  protected readonly i18n = inject(I18nService);

  constructor() {
    sincronizarConLaUrl('tab', this.store.tab, 'summary', (value) => ADMIN_TAB_IDS.includes(value));
    effect(() => {
      if (this.store.tab() !== 'summary') untracked(() => this.fachada.seccionAbierta.set(true));
    });
  }

  ngOnInit(): void {
    void this.store.cargar();
  }

  puedeSalir(): boolean | Promise<boolean> {
    return this.fachada.puedeSalir();
  }

  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.store.dirty()) event.preventDefault();
  }
}
