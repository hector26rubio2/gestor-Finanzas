import { Component, effect, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { ApiAdminRole } from '@core/api';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiSelectComponent } from '@ui/select';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';
import { PermissionSectionsComponent } from '@pages/admin/componentes/permission-picker/permission-sections';
import { RoleSheetFachada } from './role-sheet.fachada';

@Component({
  selector: 'app-role-sheet',
  imports: [
    IconComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    HlmLabel,
    HlmTextarea,
    AdminFilaInterruptorComponent,
    PermissionSectionsComponent,
    SheetPanelComponent,
    UiSelectComponent,
  ],
  providers: [RoleSheetFachada],
  template: `
    <fin-sheet-panel
      [wide]="true"
      [open]="f.open()"
      [title]="f.role() ? f.i18n.t('admin.roles.drawer.editTitle') : f.i18n.t('admin.roles.actions.create')"
      [subtitle]="f.i18n.t('admin.roles.drawer.subtitle')"
      [footer]="true"
      (closed)="closed.emit()"
    >
      <div class="flex min-w-0 flex-col divide-y divide-border">
        <section data-slot="seccion" class="flex min-w-0 flex-col gap-4 pb-5">
          <label hlmLabel class="flex flex-col items-start gap-1.5">
            {{ f.i18n.t('admin.roles.drawer.nameLabel') }}
            <input hlmInput class="min-h-11 w-full" [ngModel]="f.name()" (ngModelChange)="f.name.set($event)" />
          </label>
          <label hlmLabel class="flex flex-col items-start gap-1.5">
            {{ f.i18n.t('admin.roles.drawer.descriptionLabel') }}
            <textarea
              hlmTextarea
              rows="2"
              class="w-full"
              [ngModel]="f.description()"
              (ngModelChange)="f.description.set($event)"
            ></textarea>
          </label>
          @if (!f.role()) {
            <label hlmLabel class="flex flex-col items-start gap-1.5">
              {{ f.i18n.t('admin.roles.drawer.organizationLabel') }}
              <fin-select
                class="w-full"
                [ngModel]="f.organizationId()"
                (ngModelChange)="f.organizationId.set($event)"
                [options]="f.organizationOptions()"
                [ariaLabel]="f.i18n.t('admin.roles.drawer.organizationAriaLabel')"
              />
            </label>
          }
        </section>
        @if (f.role(); as current) {
          <section data-slot="estado-movil" class="flex flex-col gap-2 py-5 min-[600px]:hidden">
            @if (f.puedeEditar()) {
              <app-admin-fila-interruptor
                [label]="f.i18n.t('admin.roles.column.active')"
                [checked]="f.isRoleActive(current)"
                (toggled)="f.setRoleActive(current, $event)"
              />
            }
            @if (f.puedeEliminar() && !current.isSystem) {
              <button
                hlmBtn
                variant="outline"
                type="button"
                class="min-h-11 border-destructive text-destructive"
                (click)="deleteRequested.emit(current)"
              >
                <fin-icon name="trash" /> {{ f.i18n.t('admin.roles.deleteAriaLabel') }}
              </button>
            }
          </section>
        }
        <section data-slot="seccion" class="flex min-w-0 flex-col gap-3 pt-5">
          <div class="flex items-start justify-between gap-3">
            <h3 class="text-sm font-semibold">{{ f.i18n.t('admin.roles.drawer.permissionsTitle') }}</h3>
            <span class="text-sm font-semibold text-muted-foreground tabular-nums">{{ f.permissions().length }}</span>
          </div>
          <app-permission-sections
            [groups]="f.groups()"
            [checked]="f.isChecked"
            [changed]="f.cambioPermiso"
            [disabled]="!f.edicionPermitida()"
            [borrador]="f.role()?.id ?? (f.creating() ? 'nuevo' : null)"
            [organizationId]="f.organizationId()"
            [showLevel]="true"
            (toggled)="f.toggle($event)"
            (bulkChange)="f.markGroup($event)"
          />
        </section>
      </div>
      <div sheetFooter class="flex w-full gap-2 min-[600px]:w-auto">
        <button hlmBtn variant="outline" class="min-h-11 max-[599.98px]:flex-1" (click)="closed.emit()">
          <fin-icon name="close" /> {{ f.i18n.t('admin.common.cancel') }}
        </button>
        <button
          hlmBtn
          class="min-h-11 max-[599.98px]:flex-1"
          [disabled]="f.saving() || !f.edicionPermitida()"
          (click)="guardar()"
        >
          <fin-icon name="check" /> {{ f.i18n.t('admin.roles.drawer.save') }}
        </button>
      </div>
    </fin-sheet-panel>
  `,
})
export class RoleSheetComponent {
  readonly f = inject(RoleSheetFachada);
  readonly role = input<ApiAdminRole | null>(null);
  readonly creating = input(false);
  readonly closed = output<void>();
  readonly deleteRequested = output<ApiAdminRole>();

  constructor() {
    effect(() => this.f.abrir(this.role(), this.creating()));
  }

  async guardar(): Promise<void> {
    if (await this.f.guardar()) this.closed.emit();
  }
}
