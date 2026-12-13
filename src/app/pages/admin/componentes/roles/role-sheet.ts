import { IconComponent } from '@ui/icon';
import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { ApiAdminRole } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiSelectComponent } from '@ui/select';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { BulkChange } from '@pages/admin/componentes/permission-picker/permission-picker';
import { PermissionSectionsComponent } from '@pages/admin/componentes/permission-picker/permission-sections';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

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
  template: `
    <fin-sheet-panel
      [wide]="true"
      [open]="open()"
      [title]="role() ? i18n.t('admin.roles.drawer.editTitle') : i18n.t('admin.roles.actions.create')"
      [subtitle]="i18n.t('admin.roles.drawer.subtitle')"
      [footer]="true"
      (closed)="closed.emit()"
    >
      <div class="flex min-w-0 flex-col divide-y divide-border">
        <section data-slot="seccion" class="flex min-w-0 flex-col gap-4 pb-5">
          <label hlmLabel class="flex flex-col items-start gap-1.5">
            {{ i18n.t('admin.roles.drawer.nameLabel') }}
            <input hlmInput class="min-h-11 w-full" [ngModel]="name()" (ngModelChange)="name.set($event)" />
          </label>
          <label hlmLabel class="flex flex-col items-start gap-1.5">
            {{ i18n.t('admin.roles.drawer.descriptionLabel') }}
            <textarea
              hlmTextarea
              rows="2"
              class="w-full"
              [ngModel]="description()"
              (ngModelChange)="description.set($event)"
            ></textarea>
          </label>
          @if (!role()) {
            <label hlmLabel class="flex flex-col items-start gap-1.5">
              {{ i18n.t('admin.roles.drawer.organizationLabel') }}
              <fin-select
                class="w-full"
                [ngModel]="organizationId()"
                (ngModelChange)="organizationId.set($event)"
                [options]="store.organizationOptions()"
                [ariaLabel]="i18n.t('admin.roles.drawer.organizationAriaLabel')"
              />
            </label>
          }
        </section>
        @if (role(); as current) {
          <section data-slot="estado-movil" class="flex flex-col gap-2 py-5 min-[600px]:hidden">
            @if (caps.allows(P.administracion.roles.editar)) {
              <app-admin-fila-interruptor
                [label]="i18n.t('admin.roles.column.active')"
                [checked]="store.isRoleActive(current)"
                (toggled)="store.setRoleActive(current, $event)"
              />
            }
            @if (caps.allows(P.administracion.roles.eliminar) && !current.isSystem) {
              <button
                hlmBtn
                variant="outline"
                type="button"
                class="min-h-11 border-destructive text-destructive"
                (click)="deleteRequested.emit(current)"
              >
                <fin-icon name="trash" /> {{ i18n.t('admin.roles.deleteAriaLabel') }}
              </button>
            }
          </section>
        }
        <section data-slot="seccion" class="flex min-w-0 flex-col gap-3 pt-5">
          <div class="flex items-start justify-between gap-3">
            <h3 class="text-sm font-semibold">{{ i18n.t('admin.roles.drawer.permissionsTitle') }}</h3>
            <span class="text-sm font-semibold text-muted-foreground tabular-nums">{{ permissions().length }}</span>
          </div>
          <app-permission-sections
            [groups]="permisos.groups()"
            [checked]="isChecked"
            [organizationId]="organizationId()"
            [showLevel]="true"
            (toggled)="toggle($event)"
            (bulkChange)="markGroup($event)"
          />
        </section>
      </div>
      <div sheetFooter class="flex w-full gap-2 min-[600px]:w-auto">
        <button hlmBtn variant="outline" class="min-h-11 max-[599.98px]:flex-1" (click)="closed.emit()">
          <fin-icon name="close" /> {{ i18n.t('admin.common.cancel') }}
        </button>
        <button hlmBtn class="min-h-11 max-[599.98px]:flex-1" [disabled]="saving()" (click)="save()">
          <fin-icon name="check" /> {{ i18n.t('admin.roles.drawer.save') }}
        </button>
      </div>
    </fin-sheet-panel>
  `,
})
export class RoleSheetComponent {
  readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  readonly permisos = inject(AdminPermissionsStore);
  readonly i18n = inject(I18nService);
  private readonly app = inject(AppStore);
  readonly caps = inject(CAPABILITIES);
  readonly P = P;

  readonly role = input<ApiAdminRole | null>(null);
  readonly creating = input(false);
  readonly closed = output<void>();
  readonly deleteRequested = output<ApiAdminRole>();
  readonly open = computed(() => this.creating() || !!this.role());

  readonly name = signal('');
  readonly description = signal('');
  readonly organizationId = signal('');
  readonly permissions = signal<readonly string[]>([]);
  readonly saving = signal(false);

  constructor() {
    effect(() => {
      const role = this.role();
      const creating = this.creating();
      untracked(() => {
        this.name.set(role?.name ?? '');
        this.description.set(role?.description ?? '');
        this.organizationId.set(role?.organizationId ?? this.store.organizations()[0]?.id ?? '');
        this.permissions.set(role?.permissions ?? []);
        if (!role && !creating) this.saving.set(false);
      });
    });
  }

  readonly isChecked = (code: string): boolean => this.permissions().includes(code);

  toggle(code: string): void {
    this.permissions.update((current) =>
      current.includes(code) ? current.filter((x) => x !== code) : [...current, code],
    );
  }

  markGroup(change: BulkChange): void {
    const codes = change.items.map((permission) => permission.code);
    this.permissions.update((current) => {
      const rest = current.filter((code) => !codes.includes(code));
      return change.value ? [...rest, ...codes] : rest;
    });
  }

  async save(): Promise<void> {
    if (!this.name().trim()) return;
    if (!this.organizationId()) {
      this.app.toast.set(this.i18n.t('admin.toast.selectOrganization'));
      return;
    }
    this.saving.set(true);
    try {
      await this.comandos.guardarRol(this.role()?.id ?? null, {
        organizationId: this.organizationId(),
        name: this.name(),
        description: this.description(),
        capabilities: this.role()?.capabilities ?? [],
        permissions: this.permissions(),
      });
      this.closed.emit();
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      this.app.toast.set(
        reason
          ? this.i18n.t('admin.toast.saveRoleFailedReason', { reason })
          : this.i18n.t('admin.toast.saveRoleFailed'),
      );
    } finally {
      this.saving.set(false);
    }
  }
}
