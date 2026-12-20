import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { ApiPermissionDescriptor } from '@core/api';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminLabels } from '@pages/admin/admin-labels';

export interface PermissionGroup {
  name: string;
  items: readonly ApiPermissionDescriptor[];
}

export interface BulkChange {
  items: readonly ApiPermissionDescriptor[];
  value: boolean;
}

@Component({
  selector: 'app-permission-picker',
  imports: [FormsModule, HlmBadgeImports, HlmButton, HlmCheckbox, IconComponent, UiSelectComponent],
  host: { class: 'flex min-w-0 flex-col gap-3' },
  template: `
    <div
      class="@container grid min-w-0 gap-3 min-[600px]:max-[1279.98px]:@min-[34rem]:grid-cols-2 min-[600px]:max-[1279.98px]:@min-[34rem]:gap-x-8"
      data-slot="grupos-de-permisos"
    >
      @for (group of groups(); track group.name) {
        <div data-slot="grupo-permisos" class="flex min-w-0 flex-col">
          @if (groups().length > 1) {
            <h4 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {{ labels.resource(group.name) }}
            </h4>
          }
          <ul class="divide-y divide-border">
            @for (permission of group.items; track permission.code) {
              <li>
                <label
                  data-slot="fila-permiso"
                  class="flex min-h-11 min-w-0 cursor-pointer items-start gap-3 py-2"
                  [class.cursor-not-allowed]="disabled()"
                >
                  <hlm-checkbox
                    class="mt-0.5"
                    [attr.data-permiso]="permission.code"
                    [checked]="isChecked(permission.code)"
                    [disabled]="disabled()"
                    [aria-label]="permission.description"
                    (checkedChange)="toggled.emit(permission.code)"
                  />
                  <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span class="text-sm [overflow-wrap:anywhere]">{{ permission.description }}</span>
                    <small class="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {{ labels.action(permission) }} · {{ permission.code }}
                      @if (showLevel()) {
                        · {{ labels.level(permission) }}
                      }
                    </small>
                  </span>
                  @if (changed()(permission.code)) {
                    <span hlmBadge variant="outline">{{ i18n.t('admin.permissions.picker.pending') }}</span>
                  }
                </label>
              </li>
            }
          </ul>
        </div>
      }
    </div>
    @if (bulk() && !disabled()) {
      <div
        class="flex flex-wrap items-center gap-2"
        role="group"
        [attr.aria-label]="i18n.t('admin.permissions.picker.groupActions')"
      >
        <fin-select
          class="min-w-44 flex-1"
          [options]="groupOptions()"
          [ngModel]="bulkGroup()"
          (ngModelChange)="bulkGroup.set($event)"
          [ariaLabel]="i18n.t('admin.permissions.picker.group')"
        />
        <button hlmBtn variant="outline" size="sm" type="button" (click)="applyBulk(true)">
          <fin-icon name="check" /> {{ i18n.t('admin.roles.drawer.selectAll') }}
        </button>
        <button hlmBtn variant="outline" size="sm" type="button" (click)="applyBulk(false)">
          <fin-icon name="close" /> {{ i18n.t('admin.roles.drawer.clear') }}
        </button>
      </div>
    }
    @if (!hideSummary()) {
      <p class="text-xs text-muted-foreground" aria-live="polite">
        {{ i18n.t('admin.permissions.picker.summary', { selected: selected().length, total: total() }) }}
      </p>
    }
  `,
})
export class PermissionPickerComponent {
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly groups = input.required<readonly PermissionGroup[]>();
  readonly checked = input.required<(code: string) => boolean>();
  readonly changed = input<(code: string) => boolean>(() => false);
  readonly disabled = input(false);
  readonly bulk = input(false);
  readonly showLevel = input(false);
  readonly hideSummary = input(false);
  readonly toggled = output<string>();
  readonly bulkChange = output<BulkChange>();

  readonly bulkGroup = signal('');
  readonly groupOptions = computed<readonly UiOption[]>(() =>
    this.groups().map((group) => ({ value: group.name, label: this.labels.resource(group.name) })),
  );

  private readonly all = computed(() => this.groups().flatMap((group) => group.items));
  private readonly index = computed(() => new Map(this.all().map((permission) => [permission.code, permission])));
  readonly total = computed(() => this.all().length);
  readonly selected = computed(() => {
    const isChecked = this.checked();
    return this.all()
      .filter((permission) => isChecked(permission.code))
      .map((permission) => permission.code);
  });

  readonly searchText = (code: string): string => {
    const permission = this.index().get(code);
    return permission ? `${permission.description} ${permission.code}` : code;
  };

  applyBulk(value: boolean): void {
    const group = this.groups().find((item) => item.name === (this.bulkGroup() || this.groups()[0]?.name));
    if (group) this.bulkChange.emit({ items: group.items, value });
  }

  isChecked(code: string): boolean {
    return this.checked()(code);
  }

  describe(code: string): string {
    return this.index().get(code)?.description ?? code;
  }

  selectionChanged(next: readonly string[] | null | undefined): void {
    const before = new Set(this.selected());
    const after = new Set(next ?? []);
    for (const code of before) if (!after.has(code)) this.toggled.emit(code);
    for (const code of after) if (!before.has(code)) this.toggled.emit(code);
  }
}
