import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AdminFachada } from '@pages/admin/admin.fachada';
import { FichaUsuarioComponent } from '../ficha-usuario/ficha-usuario';

@Component({
  selector: 'app-panel-de-ficha',
  imports: [FichaUsuarioComponent],
  host: {
    class: 'flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4',
    role: 'complementary',
    '[attr.aria-label]': 'i18n.t("admin.ficha.title")',
    'data-slot': 'panel-de-ficha',
  },
  template: `
    @if (fachada.usuario(); as usuario) {
      <app-ficha-usuario [usuario]="usuario" />
    } @else {
      <p class="p-6 text-center text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
    }
  `,
})
export class PanelDeFichaComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
}
