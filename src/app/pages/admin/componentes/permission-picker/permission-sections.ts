import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminLabels } from '@pages/admin/admin-labels';
import { PermissionGroup, PermissionPickerComponent } from './permission-picker';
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
  imports: [HlmButton, HlmPopoverImports, IconComponent, NgTemplateOutlet, PermissionPickerComponent],
  providers: [PermissionSectionsFachada],
  host: { class: 'flex min-w-0 flex-col gap-3' },
  template: `
    <div
      class="@container min-w-0"
      [class]="
        superpuestos()
          ? 'grid grid-cols-2 items-start gap-1'
          : colapsables()
            ? 'grid items-start gap-2 @min-[42rem]:grid-cols-2'
            : 'flex flex-col divide-y divide-border'
      "
    >
      @for (group of visibleGroups(); track group.name) {
        <section
          data-slot="seccion-permisos"
          [attr.data-modulo-permisos]="group.name"
          class="flex min-w-0 flex-col"
          [class]="colapsables() ? 'rounded-lg border border-border px-2.5' : ''"
        >
          <header
            #cabeceraModulo
            class="flex min-w-0 items-center"
            [class]="superpuestos() ? 'min-h-9 gap-1 py-0.5' : 'min-h-11 gap-2 py-1'"
          >
            <button
              hlmBtn
              type="button"
              size="icon-sm"
              variant="outline"
              role="checkbox"
              data-slot="acceso-modulo"
              class="size-7 shrink-0"
              [class.bg-primary]="enabled(group)"
              [class.text-primary-foreground]="enabled(group)"
              [attr.aria-checked]="enabled(group)"
              [attr.aria-label]="
                i18n.t(
                  enabled(group) ? 'admin.permissions.section.removeAccess' : 'admin.permissions.section.chooseAccess',
                  { name: labels.resource(group.name) }
                )
              "
              [disabled]="disabled() || funcionDeshabilitada(group)"
              (click)="alternarAcceso(group, cabeceraModulo)"
            >
              @if (enabled(group)) {
                <fin-icon name="check" aria-hidden="true" />
              }
            </button>
            @if (superpuestos()) {
              <hlm-popover class="min-w-0 flex-1" align="start">
                <button
                  hlmPopoverTrigger
                  hlmBtn
                  variant="ghost"
                  type="button"
                  data-slot="plegar-permisos"
                  class="min-h-8 w-full min-w-0 justify-between gap-1 whitespace-normal px-1.5 py-0.5 text-start"
                >
                  <span class="grid min-w-0">
                    <b class="text-sm leading-4 [overflow-wrap:anywhere]">{{ labels.resource(group.name) }}</b>
                    <ng-container [ngTemplateOutlet]="estado" />
                  </span>
                  <fin-icon name="chevronDown" aria-hidden="true" />
                </button>
                <div
                  *hlmPopoverPortal
                  hlmPopoverContent
                  data-slot="permisos-modulo-superpuesto"
                  [attr.data-modulo]="group.name"
                  [attr.aria-label]="labels.resource(group.name)"
                  class="min-h-0 max-h-[min(32rem,65dvh)] w-[min(29rem,calc(100vw-2rem))] gap-2 overflow-hidden p-3"
                >
                  <h4 class="shrink-0 text-sm font-semibold">{{ labels.resource(group.name) }}</h4>
                  <div
                    data-slot="permisos-modulo-scroll"
                    class="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1"
                  >
                    <ng-container [ngTemplateOutlet]="permisos" />
                  </div>
                </div>
              </hlm-popover>
            } @else if (colapsables()) {
              <button
                hlmBtn
                variant="ghost"
                type="button"
                data-slot="plegar-permisos"
                class="min-h-10 min-w-0 flex-1 justify-between gap-2 whitespace-normal px-2 text-start"
                [attr.aria-expanded]="expandida(group)"
                [attr.aria-controls]="idDeGrupo(group)"
                (click)="alternarVisibilidad(group)"
              >
                <span class="grid min-w-0 gap-0.5">
                  <b class="text-sm [overflow-wrap:anywhere]">{{ labels.resource(group.name) }}</b>
                  <ng-container [ngTemplateOutlet]="estado" />
                </span>
                <fin-icon [name]="expandida(group) ? 'chevronUp' : 'chevronDown'" aria-hidden="true" />
              </button>
            } @else {
              <span class="flex min-w-0 flex-1 flex-col">
                <b class="text-sm [overflow-wrap:anywhere]">{{ labels.resource(group.name) }}</b>
                <ng-container [ngTemplateOutlet]="estado" />
              </span>
            }
            <ng-template #estado>
              <small class="text-xs leading-3 text-muted-foreground">{{
                i18n.t('admin.permissions.section.count', { selected: countIn(group), total: group.items.length })
              }}</small>
              @if (funcionDeshabilitada(group)) {
                <small class="text-xs text-muted-foreground">{{
                  i18n.t('admin.permissions.section.savedFlagOff')
                }}</small>
              }
              @if (alterado(group)) {
                <small class="text-xs text-muted-foreground">{{ i18n.t('admin.common.unsaved') }}</small>
              }
            </ng-template>
          </header>
          @if (!superpuestos() && expandida(group)) {
            <div class="border-t border-border pb-2.5 ps-1" [id]="idDeGrupo(group)">
              <ng-container [ngTemplateOutlet]="permisos" />
            </div>
          }
          <ng-template #permisos>
            <app-permission-picker
              [groups]="[group]"
              [checked]="checked()"
              [changed]="changed()"
              [disabled]="disabled() || funcionDeshabilitada(group)"
              [showLevel]="showLevel()"
              [hideSummary]="true"
              (toggled)="toggled.emit($event)"
            />
          </ng-template>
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
  private contextoSuspendido = '';
  readonly colapsables = input(false);
  readonly superpuestos = input(false);
  private readonly abiertos = signal<ReadonlySet<string>>(new Set());

  private sincronizarContexto(): void {
    const contexto = JSON.stringify([this.borrador(), this.organizationId()]);
    if (contexto !== this.contextoSuspendido) {
      this.contextoSuspendido = contexto;
      this.abiertos.set(new Set());
    }
  }
  readonly disabled = input(false);
  readonly showLevel = input(false);
  readonly toggled = output<string>();
  readonly accesoRetirado = output<readonly string[]>();

  private readonly disabledFeatures = computed(() => {
    return this.fachada.funcionesDeshabilitadas(this.organizationId());
  });

  readonly visibleGroups = computed(() =>
    this.groups().filter((group) => !this.funcionDeshabilitada(group) || this.enabled(group) || this.alterado(group)),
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

  funcionDeshabilitada(group: PermissionGroup): boolean {
    const feature = RESOURCE_FEATURE[group.name];
    return !!feature && this.disabledFeatures().has(feature);
  }

  idDeGrupo(group: PermissionGroup): string {
    return 'rol-permisos-' + group.name;
  }

  expandida(group: PermissionGroup): boolean {
    return this.colapsables() || this.superpuestos() ? this.abiertos().has(group.name) : this.enabled(group);
  }

  alternarAcceso(group: PermissionGroup, cabecera: HTMLElement): void {
    if (this.disabled() || this.funcionDeshabilitada(group)) return;
    const actuales = group.items.map(({ code }) => code).filter(this.checked());
    if (actuales.length) {
      this.accesoRetirado.emit(actuales);
    } else if (this.superpuestos()) {
      const disparador = cabecera.querySelector<HTMLButtonElement>('[data-slot="plegar-permisos"]');
      if (disparador && disparador.getAttribute('aria-expanded') !== 'true') disparador.click();
    } else {
      this.visibilidadDeGrupo(group, true);
    }
  }

  alternarVisibilidad(group: PermissionGroup): void {
    this.visibilidadDeGrupo(group, !this.expandida(group));
  }

  visibilidadDeGrupo(group: PermissionGroup, abierta: boolean): void {
    this.abiertos.update((actual) => {
      if (actual.has(group.name) === abierta) return actual;
      const siguientes = new Set(actual);
      if (abierta) siguientes.add(group.name);
      else siguientes.delete(group.name);
      return siguientes;
    });
  }
}
