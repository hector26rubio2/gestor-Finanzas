import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { PeopleEscritorioComponent } from './vistas/escritorio/people-escritorio/people-escritorio';
import { PeopleMovilComponent } from './vistas/movil/people-movil/people-movil';
import { PeopleTabletaComponent } from './vistas/tableta/people-tableta/people-tableta';
import { PeopleUltraComponent } from './vistas/ultra/people-ultra/people-ultra';
import { PeopleFachada } from './people.fachada';

@Component({
  selector: 'app-people-tab',
  imports: [HlmButton, PeopleMovilComponent, PeopleTabletaComponent, PeopleEscritorioComponent, PeopleUltraComponent],
  providers: [PeopleFachada],
  template: `
    @if (fachada.errorDeSaldos()) {
      <section
        class="grid min-w-0 justify-items-start gap-2 rounded-card bg-card p-4 shadow-card"
        data-slot="personas-saldos-no-disponibles"
      >
        <div role="status">
          <h2 class="text-base font-semibold">{{ fachada.i18n.t('people.balanceLoadError') }}</h2>
          <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('people.balanceLoadErrorHint') }}</p>
        </div>
        <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="fachada.reintentarSaldos()">
          {{ fachada.i18n.t('table.error.retry') }}
        </button>
      </section>
    } @else {
      @switch (pantalla.dispositivo()) {
        @case ('movil') {
          @defer (on immediate) {
            <app-people-movil />
          }
        }
        @case ('tableta') {
          @defer (on immediate) {
            <app-people-tableta />
          }
        }
        @case ('escritorio') {
          @defer (on immediate) {
            <app-people-escritorio />
          }
        }
        @case ('ultra') {
          @defer (on immediate) {
            <app-people-ultra />
          }
        }
      }
    }
  `,
  host: {
    class: `${TAB_PAGE_HOST_CLASS} overflow-y-auto min-[600px]:-mb-8`,
  },
})
export class PeopleTabComponent {
  protected readonly pantalla = inject(Pantalla);
  protected readonly fachada = inject(PeopleFachada);
}
