import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { PanelDerechoComponent, PanelSeccionComponent } from '@ui/panel-derecho';
import { AccountsFachada } from '../../../accounts.fachada';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';
import { AccountsEscritorioComponent } from '../../escritorio/accounts-escritorio/accounts-escritorio';

@Component({
  selector: 'app-accounts-ultra',
  imports: [PanelDerechoComponent, PanelSeccionComponent, AccountsEscritorioComponent, IndicadoresDeCuentasComponent],
  template: `
    <app-accounts-escritorio class="max-w-[110rem]" />
    <fin-panel-derecho [etiqueta]="i18n.t('accounts.panel.label')">
      <fin-panel-seccion [titulo]="i18n.t('accounts.panel.label')" icono="accounts">
        <div
          data-tour="cuentas-kpis"
          data-slot="indicadores"
          class="grid gap-3 [&_.truncate]:line-clamp-2 [&_.truncate]:break-words [&_.truncate]:whitespace-normal"
        >
          <fin-cuentas-indicadores />
        </div>
      </fin-panel-seccion>
    </fin-panel-derecho>
  `,
  host: { class: 'flex min-h-0 min-w-0 flex-1 items-stretch gap-4', 'data-slot': 'cuentas-ultra' },
})
export class AccountsUltraComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
}
