import { Component, OnInit, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { Pantalla } from '@ui/pantalla';
import { PreferencesEscritorioComponent } from './dispositivos/preferences-escritorio';
import { PreferencesMovilComponent } from './dispositivos/preferences-movil';
import { PreferencesTabletaComponent } from './dispositivos/preferences-tableta';
import { PreferencesUltraComponent } from './dispositivos/preferences-ultra';
import { PreferencesFachada } from './preferences-fachada';

@Component({
  selector: 'app-preferences-tab',
  imports: [
    ConfirmDialogComponent,
    PreferencesEscritorioComponent,
    PreferencesMovilComponent,
    PreferencesTabletaComponent,
    PreferencesUltraComponent,
  ],
  providers: [PreferencesFachada],
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <app-preferences-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <app-preferences-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <app-preferences-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-preferences-ultra />
        }
      }
    }
    <fin-confirm-dialog
      [open]="fachada.porDesactivar() !== null"
      [title]="fachada.i18n.t('preferences.categories.deactivateTitle', { name: fachada.porDesactivar()?.name ?? '' })"
      [description]="fachada.textoDeDesactivar()"
      [confirmLabel]="fachada.i18n.t('preferences.categories.deactivate')"
      [cancelLabel]="fachada.i18n.t('form.actions.cancel')"
      (confirmed)="fachada.desactivarCategoria()"
      (dismissed)="fachada.porDesactivar.set(null)"
    />
  `,
  host: { class: TAB_PAGE_HOST_CLASS },
})
export class PreferencesTabComponent implements OnInit {
  protected readonly pantalla = inject(Pantalla);
  protected readonly fachada = inject(PreferencesFachada);

  ngOnInit(): void {
    this.fachada.ngOnInit();
  }
}
