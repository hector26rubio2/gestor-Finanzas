import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/session';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../dashboard-fachada';

@Component({
  selector: 'fin-inicio-personalizar',
  imports: [HlmButton, IconComponent],
  host: { 'data-slot': 'customize', 'data-tour': 'dashboard-panel' },
  template: `
    @if (f.layout.customized()) {
      <button hlmBtn variant="ghost" type="button" class="min-h-11" (click)="f.layout.reset()">
        <fin-icon name="undo" /> {{ f.i18n.t('dashboard.layout.reset') }}
      </button>
    }
    @if (f.caps.allows(P.dashboard.widget.crear)) {
      <button
        data-tour="dashboard-crear-widget"
        hlmBtn
        variant="outline"
        type="button"
        class="min-h-11"
        (click)="f.widgetCreatorOpen.set(true)"
      >
        <fin-icon name="plus" /> {{ f.i18n.t('dashboard.actions.createWidget') }}
      </button>
      @if (f.availableKpiFormulaOptions().length) {
        <button
          data-tour="dashboard-crear-kpi"
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11"
          (click)="f.openKpiCreator()"
        >
          <fin-icon name="plus" /> {{ f.i18n.t('dashboard.actions.createIndicator') }}
        </button>
      }
    }
    @if (f.caps.allows(P.dashboard.widget.deshabilitar)) {
      @for (widget of f.hidden(); track widget.id) {
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11"
          [attr.aria-label]="f.i18n.t('dashboard.customizePanel.show', { title: widget.title })"
          (click)="f.edicion.show(widget.id)"
        >
          <fin-icon name="plus" /> {{ widget.title }}
        </button>
      }
      @for (kpi of f.kpisOcultos(); track kpi.id) {
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11"
          [attr.aria-label]="f.i18n.t('dashboard.customizePanel.show', { title: kpi.label })"
          (click)="f.mostrarKpi(kpi.id)"
        >
          <fin-icon name="plus" /> {{ kpi.label }}
        </button>
      }
      @if (!f.hayOcultos()) {
        <span class="text-xs text-muted-foreground">{{ f.i18n.t('dashboard.customizePanel.allVisible') }}</span>
      }
    }
  `,
})
export class InicioPersonalizarComponent {
  readonly f = inject(DashboardFachada);
  readonly P = P;
}
