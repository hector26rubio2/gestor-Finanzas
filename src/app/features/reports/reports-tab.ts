import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { ReportsEscritorioComponent } from './vistas/escritorio/reports-escritorio/reports-escritorio';
import { ReportsMovilComponent } from './vistas/movil/reports-movil/reports-movil';
import { ReportsTabletaComponent } from './vistas/tableta/reports-tableta/reports-tableta';
import { ReportsUltraComponent } from './vistas/ultra/reports-ultra/reports-ultra';
import { ReportsFachada } from './reports.fachada';

@Component({
  selector: 'app-reports-tab',
  imports: [ReportsMovilComponent, ReportsTabletaComponent, ReportsEscritorioComponent, ReportsUltraComponent],
  providers: [ReportsFachada],
  template: `
    @if (fachada.errorDeCarga()) {
      <section role="alert" class="grid justify-items-start gap-3 p-4">
        {{ fachada.i18n.t('reports.loadError') }}
        <button
          type="button"
          class="min-h-11 rounded-lg bg-primary px-4 text-primary-foreground"
          (click)="fachada.reintentar()"
        >
          {{ fachada.i18n.t('table.error.retry') }}
        </button>
      </section>
    } @else {
      @if (fachada.parcial()) {
        <p role="status" class="p-3 font-semibold">{{ fachada.i18n.t('reports.partialWarning') }}</p>
      }
      @switch (pantalla.dispositivo()) {
        @case ('movil') {
          @defer (on immediate) {
            <app-reports-movil />
          }
        }
        @case ('tableta') {
          @defer (on immediate) {
            <app-reports-tableta />
          }
        }
        @case ('escritorio') {
          @defer (on immediate) {
            <app-reports-escritorio />
          }
        }
        @case ('ultra') {
          @defer (on immediate) {
            <app-reports-ultra />
          }
        }
      }
    }
  `,
  host: { class: `${TAB_PAGE_HOST_CLASS} overflow-y-auto max-[599.98px]:overflow-x-hidden` },
})
export class ReportsTabComponent {
  protected readonly pantalla = inject(Pantalla);
  protected readonly fachada = inject(ReportsFachada);
}
