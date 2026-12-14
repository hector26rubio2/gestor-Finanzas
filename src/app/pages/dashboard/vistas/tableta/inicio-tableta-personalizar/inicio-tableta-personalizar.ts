import { Component, inject, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { InicioPersonalizarComponent } from '../../../componentes/inicio-personalizar/inicio-personalizar';
import { DashboardFachada } from '../../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-tableta-personalizar',
  imports: [HlmButton, IconComponent, InicioPersonalizarComponent],
  host: { class: 'grid min-w-0 content-start gap-4', 'data-slot': 'personalizar-tableta' },
  template: `
    <header class="flex items-center justify-between gap-2">
      <h2 class="text-lg font-bold">{{ f.i18n.t('dashboard.customize.sheetTitle') }}</h2>
      <button
        hlmBtn
        variant="ghost"
        size="icon"
        type="button"
        class="size-11 rounded-lg"
        data-slot="cerrar-personalizar"
        [attr.aria-label]="f.i18n.t('overlay.close')"
        (click)="terminar.emit()"
      >
        <fin-icon name="close" />
      </button>
    </header>
    <fin-inicio-personalizar data-tour="dashboard-panel" class="flex flex-wrap gap-2" />
    <button hlmBtn type="button" class="h-11 rounded-lg" data-slot="terminar-personalizar" (click)="terminar.emit()">
      {{ f.i18n.t('dashboard.customize.done') }}
    </button>
  `,
})
export class InicioTabletaPersonalizarComponent {
  protected readonly f = inject(DashboardFachada);
  readonly terminar = output<void>();
}
