import { Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { OverlayComponent } from '@ui/overlay';
import { Pantalla } from '@ui/pantalla';
import { UiSelectComponent } from '@ui/select';
import { DashboardFachada } from '../../dashboard.fachada';
import { CreadorDeWidgetComponent } from '../../widgets/creador-de-widget/creador-de-widget';

@Component({
  selector: 'fin-inicio-overlays',
  imports: [
    ConfirmDialogComponent,
    CreadorDeWidgetComponent,
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    IconComponent,
    OverlayComponent,
    RouterLink,
    UiSelectComponent,
  ],
  host: { style: 'display: contents' },
  template: `
    @if (f.widgetCreatorOpen() && f.puedeCrearWidgetVisible()) {
      <fin-creador-de-widget
        [ladoTableta]="ladoCreadorTableta()"
        [tiposPermitidos]="f.enEstadistica() ? f.tiposEstadisticos() : null"
        [otherTypeOptions]="f.otherWidgetTypeOptions()"
        [dimensionOptions]="f.dimensionOptions()"
        [measureOptions]="f.measureOptions()"
        [opcionDe]="f.opcionDeWidget"
        [hayDatos]="f.movements().length > 0"
        [puedeCrear]="f.puedeCrearWidgetVisible()"
        (creado)="f.agregarWidget($event)"
        (cerrado)="f.widgetCreatorOpen.set(false)"
      />
    }
    @if (f.kpiCreatorOpen()) {
      <fin-overlay
        [title]="f.i18n.t('dashboard.actions.createIndicator')"
        mode="modal"
        (closed)="f.kpiCreatorOpen.set(false)"
      >
        <form class="grid gap-3.5" (submit)="f.createKpi($event)">
          <fin-field [label]="f.i18n.t('dashboard.widgetForm.name')">
            <input
              data-tour="kpi-nombre"
              hlmInput
              name="kpiLabel"
              [(ngModel)]="f.newKpiLabel"
              required
              maxlength="48"
            />
          </fin-field>
          <fin-field data-tour="kpi-filtro" [label]="f.i18n.t('dashboard.kpiForm.filter.dimension')">
            <fin-select
              name="kpiFilterDimension"
              [ngModel]="f.newKpiDimension()"
              (ngModelChange)="f.newKpiDimension.set($event); f.newKpiFilterValue = ''"
              [options]="f.filterDimensionOptions()"
              [ariaLabel]="f.i18n.t('dashboard.kpiForm.filter.dimension')"
            />
          </fin-field>
          @if (f.newKpiDimension() !== 'none') {
            <fin-field [label]="f.i18n.t('dashboard.kpiForm.filter.value')">
              <fin-select
                name="kpiFilterValue"
                [(ngModel)]="f.newKpiFilterValue"
                [options]="f.filterValueOptions()"
                [ariaLabel]="f.i18n.t('dashboard.kpiForm.filter.value')"
              />
            </fin-field>
          }
          <fin-field data-tour="kpi-medida" [label]="f.i18n.t('dashboard.widgetActions.measure.ariaLabel')">
            <fin-select
              name="kpiMeasure"
              [(ngModel)]="f.newKpiFormula"
              [options]="f.creatorFormulaOptions()"
              [ariaLabel]="f.i18n.t('dashboard.kpiForm.measure.ariaLabel')"
            />
          </fin-field>
          <p class="text-muted-foreground">{{ f.i18n.t('dashboard.kpiForm.note') }}</p>
          <div class="flex justify-end gap-2">
            <button hlmBtn variant="outline" type="button" (click)="f.kpiCreatorOpen.set(false)">
              <fin-icon name="close" /> {{ f.i18n.t('dashboard.widgetForm.cancel') }}</button
            ><button data-tour="kpi-guardar" hlmBtn type="submit">{{ f.i18n.t('dashboard.kpiForm.submit') }}</button>
          </div>
        </form>
      </fin-overlay>
    }
    @if (f.kpiPorEliminar(); as porEliminar) {
      <fin-confirm-dialog
        [open]="true"
        [title]="f.i18n.t('dashboard.kpi.delete.title')"
        [description]="f.i18n.t('dashboard.kpi.delete.detail', { label: porEliminar.label })"
        [confirmLabel]="f.i18n.t('dashboard.kpi.delete.confirm')"
        [cancelLabel]="f.i18n.t('dashboard.widgetForm.cancel')"
        (confirmed)="f.confirmarEliminarKpi()"
        (dismissed)="f.kpiPorEliminar.set(null)"
      />
    }
    @if (f.selectedMovement(); as movement) {
      <fin-overlay
        [title]="f.i18n.t('workspace.inspector.title.movement')"
        mode="inspector"
        [inspectorTabletaCompacto]="true"
        (closed)="f.cerrarInspector()"
        ><div class="grid min-w-0 gap-3.5">
          <span class="text-xs tracking-[0.12em] text-primary">{{ f.i18n.t('dashboard.detailModal.kicker') }}</span>
          <h2 class="min-w-0 wrap-anywhere">{{ movement.description }}</h2>
          <strong class="text-[1.8rem]">{{ f.dinero(movement.amount) }}</strong>
          <dl
            class="grid gap-2.5 [&>div]:flex [&>div]:justify-between [&>div]:border-b [&>div]:border-border [&>div]:pb-2.5 [&_dt]:text-muted-foreground"
          >
            <div>
              <dt>{{ f.i18n.t('dashboard.detail.date') }}</dt>
              <dd>{{ movement.date }}</dd>
            </div>
            <div>
              <dt>{{ f.i18n.t('dashboard.detail.category') }}</dt>
              <dd>{{ movement.category }}</dd>
            </div>
            <div>
              <dt>{{ f.i18n.t('dashboard.detail.account') }}</dt>
              <dd>{{ f.nombreDeCuenta(movement.accountId) }}</dd>
            </div>
            <div>
              <dt>{{ f.i18n.t('workspace.inspector.facts.status') }}</dt>
              <dd>
                {{
                  movement.status === 'confirmed'
                    ? f.i18n.t('dashboard.detailModal.confirmed')
                    : f.i18n.t('dashboard.detailModal.pending')
                }}
              </dd>
            </div>
          </dl>
          <a
            hlmBtn
            class="h-11 w-full"
            routerLink="/movements"
            [queryParams]="{ periodo: f.verTodosParams().periodo, movimiento: movement.id }"
            (click)="f.cerrarInspector()"
            >{{ f.i18n.t('dashboard.detailModal.openInMovements') }}</a
          >
        </div></fin-overlay
      >
    }
  `,
})
export class InicioOverlaysComponent {
  readonly f = inject(DashboardFachada);
  readonly tableta = input(false);
  private readonly orientacion = inject(Pantalla).orientacion;
  protected readonly ladoCreadorTableta = computed(() =>
    this.tableta() ? (this.orientacion() === 'horizontal' ? 'right' : 'bottom') : null,
  );
}
