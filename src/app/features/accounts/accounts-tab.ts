import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { AccountsFachada } from './accounts-fachada';
import { AccountsEscritorioComponent } from './dispositivos/accounts-escritorio';
import { AccountsMovilComponent } from './dispositivos/accounts-movil';
import { AccountsTabletaComponent } from './dispositivos/accounts-tableta';
import { AccountsUltraComponent } from './dispositivos/accounts-ultra';

@Component({
  selector: 'app-accounts-tab',
  imports: [AccountsMovilComponent, AccountsTabletaComponent, AccountsEscritorioComponent, AccountsUltraComponent],
  providers: [AccountsFachada],
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <app-accounts-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <app-accounts-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <app-accounts-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-accounts-ultra />
        }
      }
    }
  `,
  host: { class: `${TAB_PAGE_HOST_CLASS} overflow-y-auto max-[599.98px]:overflow-x-hidden` },
})
export class AccountsTabComponent {
  protected readonly pantalla = inject(Pantalla);
}
