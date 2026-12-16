import { Component, computed, effect, inject, input, output, untracked } from '@angular/core';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminLabels } from '@pages/admin/admin-labels';
import { BulkChange, PermissionGroup, PermissionPickerComponent } from './permission-picker';
import { PermissionSectionsFachada } from './permission-sections.fachada';

export const RESOURCE_FEATURE: Readonly<Record<string, string>> = {
  dashboard: 'dashboard',
  movimientos: 'movements',
  calendario: 'calendar',
  cuentas: 'accounts',
  personas: 'people',
  patrimonio: 'portfolio',
  planificacion: 'planning',
  importacion: 'import',
  reportes: 'reports',
  notificaciones: 'notifications',
  preferencias: 'settings',
};

@Component({
  selector: 'app-permission-sections',
  imports: [HlmSwitch, IconComponent, PermissionPickerComponent],
  providers: [PermissionSectionsFachada],
  host: { class: 'flex min-w-0 flex-col gap-3' },
  template: `
    <div class="flex min-w-0 flex-col divide-y divide-border">
      @for (group of visibleGroups(); track group.name) {
        <section data-slot="seccion-permisos" class="flex min-w-0 flex-col" [class.opacity-70]="!enabled(group)">
          <header class="flex min-h-11 items-center gap-3 py-2">
            <hlm-switch
              [checked]="enabled(group)"
              [disabled]="disabled()"
              [aria-label]="i18n.t('admin.permissions.section.toggle', { name: labels.resource(group.name) })"
              (checkedChange)="setEnabled(group, $event)"
            />
            <span class="flex min-w-0 flex-1 flex-col">
              <b class="text-sm [overflow-wrap:anywhere]">{{ labels.resource(group.name) }}</b>
              <small class="text-xs text-muted-foreground">{{
                i18n.t('admin.permissions.section.count', { selected: countIn(group), total: group.items.length })
              }}</small>
              @if (alterado(group)) {
                <small class="text-xs text-muted-foreground">{{ i18n.t('admin.common.unsaved') }}</small>
              }
            </span>
          </header>
          @if (enabled(group)) {
            <div class="pb-3 ps-1">
              <app-permission-picker
                [groups]="[group]"
                [checked]="checked()"
                [changed]="changed()"
                [disabled]="disabled()"
                [showLevel]="showLevel()"
                [hideSummary]="true"
                (toggled)="toggled.emit($event)"
              />
            </div>
          }
        </section>
      }
    </div>
    @if (hiddenCount() > 0) {
      <p class="flex items-center gap-2 text-xs text-muted-foreground">
        <fin-icon name="info" />{{ i18n.t('admin.permissions.section.hidden', { count: hiddenCount() }) }}
      </p>
    }
  `,
})
export class PermissionSectionsComponent {
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  private readonly fachada = inject(PermissionSectionsFachada);

  readonly groups = input.required<readonly PermissionGroup[]>();
  readonly checked = input.required<(code: string) => boolean>();
  readonly changed = input<(code: string) => boolean>(() => false);
  readonly organizationId = input<string | null>(null);
  readonly borrador = input<string | null>(null);
  private borradorSuspendido = new Map<string, readonly PermissionGroup['items'][number][]>();
  private contextoSuspendido = '';

  private sincronizarContexto(): void {
    const contexto = JSON.stringify([this.borrador(), this.organizationId()]);
    if (contexto !== this.contextoSuspendido) {
      this.contextoSuspendido = contexto;
      this.borradorSuspendido.clear();
    }
  }
  readonly disabled = input(false);
  readonly showLevel = input(false);
  readonly toggled = output<string>();
  readonly bulkChange = output<BulkChange>();

  private readonly disabledFeatures = computed(() => {
    return this.fachada.funcionesDeshabilitadas(this.organizationId());
  });

  readonly visibleGroups = computed(() =>
    this.groups().filter((group) => {
      const feature = RESOURCE_FEATURE[group.name];
      return !feature || !this.disabledFeatures().has(feature);
    }),
  );
  readonly hiddenCount = computed(() => this.groups().length - this.visibleGroups().length);

  constructor() {
    effect(() => {
      this.sincronizarContexto();
      const organizationId = this.organizationId();
      if (organizationId) untracked(() => this.fachada.cargarDe(organizationId));
    });
  }

  countIn(group: PermissionGroup): number {
    const isChecked = this.checked();
    return group.items.filter((permission) => isChecked(permission.code)).length;
  }

  enabled(group: PermissionGroup): boolean {
    return this.countIn(group) > 0;
  }

  alterado(group: PermissionGroup): boolean {
    return group.items.some((permiso) => this.changed()(permiso.code));
  }

  setEnabled(group: PermissionGroup, on: boolean): void {
    this.sincronizarContexto();
    if (on) {
      const previos = this.borradorSuspendido.get(group.name);
      if (previos?.length) {
        this.borradorSuspendido.delete(group.name);
        const vigentes = new Set(group.items.map((p) => p.code));
        const items = previos.filter((p) => vigentes.has(p.code));
        if (items.length) {
          this.bulkChange.emit({ items, value: true });
          return;
        }
      }
      const base =
        group.items.find((p) => p.code === group.name + '.ver') ??
        group.items.find((permission) => permission.action === 1) ??
        group.items[0];
      if (base && this.countIn(group) === 0) this.toggled.emit(base.code);
      return;
    }
    const elegidos = group.items.filter((p) => this.checked()(p.code));
    if (elegidos.length) {
      this.borradorSuspendido.set(group.name, elegidos);
      this.bulkChange.emit({ items: group.items, value: false });
    }
  }
}
