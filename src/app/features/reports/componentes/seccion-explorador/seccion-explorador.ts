import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ExploradorDeReportesComponent } from '../explorador-de-reportes/explorador-de-reportes';

@Component({
  selector: 'fin-seccion-explorador',
  imports: [ExploradorDeReportesComponent],
  template: `
    <header>
      <h2 class="text-base font-semibold">{{ i18n.t('reports.explorer.title') }}</h2>
      <p class="text-xs text-muted-foreground">{{ i18n.t('reports.explorer.description') }}</p>
    </header>
    <fin-explorador-de-reportes [estructuraDeEscritorio]="estructuraDeEscritorio()" />
  `,
  host: { class: 'flex min-w-0 flex-col gap-3.5', 'data-slot': 'explorador' },
})
export class SeccionExploradorComponent {
  readonly estructuraDeEscritorio = input(false);
  protected readonly i18n = inject(I18nService);
}
