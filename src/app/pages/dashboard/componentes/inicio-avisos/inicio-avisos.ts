import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { Component, inject } from '@angular/core';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-avisos',
  imports: [HlmAlertImports, IconComponent],
  host: { class: 'grid min-w-0 gap-3', 'data-slot': 'inicio-avisos' },
  template: `
    @if (f.soloLectura()) {
      <div hlmAlert data-slot="solo-lectura" role="status">
        <fin-icon name="shield" />
        <h2 hlmAlertTitle>{{ f.i18n.t('dashboard.readOnly.title') }}</h2>
        <p hlmAlertDescription>{{ f.i18n.t('dashboard.readOnly.detail') }}</p>
      </div>
    }
    @if (f.nadaQueMostrar()) {
      <section
        data-slot="sin-acceso"
        class="grid justify-items-start gap-2 rounded-lg border border-border bg-card p-7"
        role="status"
      >
        <h2 class="text-[1.05rem]">{{ f.i18n.t('dashboard.noAccess.title') }}</h2>
        <p class="max-w-[60ch] text-muted-foreground">{{ f.i18n.t('dashboard.noAccess.detail') }}</p>
      </section>
    }
  `,
})
export class InicioAvisosComponent {
  readonly f = inject(DashboardFachada);
}
