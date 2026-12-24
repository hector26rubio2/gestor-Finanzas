import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { AccountsFachada } from './accounts.fachada';
import { AccountsEscritorioComponent } from './vistas/escritorio/accounts-escritorio/accounts-escritorio';
import { AccountsMovilComponent } from './vistas/movil/accounts-movil/accounts-movil';
import { AccountsTabletaComponent } from './vistas/tableta/accounts-tableta/accounts-tableta';
import { AccountsUltraComponent } from './vistas/ultra/accounts-ultra/accounts-ultra';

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
  host: {
    class: `${TAB_PAGE_HOST_CLASS} overflow-y-auto min-[600px]:-mb-8 max-[599.98px]:overflow-x-hidden`,
  },
})
export class AccountsTabComponent {
  protected readonly pantalla = inject(Pantalla);
}
