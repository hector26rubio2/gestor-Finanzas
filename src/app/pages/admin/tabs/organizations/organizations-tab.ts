import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { ApiAdminOrganization } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { CAPABILITIES, AppStore } from '@core/state';
import { ChipEstadoComponent } from '@ui/chips';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { DataTableComponent, TableColumn, FinTableCellDirective } from '@ui/data-table';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { OptionRowComponent } from '@ui/option-row';
import { Pantalla } from '@ui/pantalla';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminGridComponent } from '@pages/admin/panel/admin-grid';
import { AdminPanelComponent } from '@pages/admin/panel/admin-panel';
import { FilaDeListaComponent } from '@pages/admin/partes/fila-de-lista';
import { OrganizationSheetComponent } from './organization-sheet';

const CODIGO_DE_MONEDA = /^[A-Z]{3}$/;

@Component({
  selector: 'app-admin-organizations-tab',
  imports: [
    FormsModule,
    HlmBadge,
    HlmButton,
    HlmInput,
    HlmLabel,
    HlmSwitch,
    AdminGridComponent,
    AdminPanelComponent,
    DataTableComponent,
    FinTableCellDirective,
    ChipEstadoComponent,
    FilaDeListaComponent,
    HojaComponent,
    IconComponent,
    OptionRowComponent,
    OrganizationSheetComponent,
    SheetPanelComponent,
    ConfirmDialogComponent,
    UiSelectComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  template: `
    <fin-confirm-dialog
      class="contents"
      [open]="confirmingConsolidation()"
      [title]="i18n.t('admin.organizations.consolidate.title')"
      [description]="i18n.t('admin.organizations.consolidate.description')"
      [confirmLabel]="i18n.t('admin.organizations.consolidate.confirm')"
      [cancelLabel]="i18n.t('admin.common.cancel')"
      (confirmed)="consolidate()"
      (dismissed)="confirmingConsolidation.set(false)"
    />
    <fin-confirm-dialog
      class="contents"
      [open]="!!deleting()"
      [title]="i18n.t('admin.organizations.delete.title', { name: deleting()?.name ?? '' })"
      [description]="i18n.t('admin.organizations.delete.description')"
      [confirmLabel]="i18n.t('admin.organizations.delete.confirm')"
      [cancelLabel]="i18n.t('admin.common.cancel')"
      (confirmed)="confirmDelete()"
      (dismissed)="deleting.set(null)"
    />
    @if (pantalla.dispositivo() === 'movil') {
      <section class="flex min-w-0 flex-col gap-3" data-slot="organizaciones-movil">
        <div class="flex flex-wrap items-center gap-2">
          @if (caps.allows(P.administracion.organizaciones.crear)) {
            <button hlmBtn class="min-h-11 flex-1" (click)="creating.set(true)">
              <fin-icon name="plus" /> {{ i18n.t('admin.organizations.actions.create') }}
            </button>
          }
          @if (canConsolidate()) {
            <button hlmBtn variant="outline" class="min-h-11 flex-1" (click)="confirmingConsolidation.set(true)">
              <fin-icon name="layers" /> {{ i18n.t('admin.organizations.consolidate.action') }}
            </button>
          }
        </div>
        <label class="flex min-h-11 items-center justify-between gap-3 px-1 text-sm">
          {{ i18n.t('admin.organizations.showArchived') }}
          <hlm-switch
            [checked]="showArchived()"
            [aria-label]="i18n.t('admin.organizations.showArchived')"
            (checkedChange)="showArchived.set($event)"
          />
        </label>
        <ul
          data-slot="lista-movil-organizations"
          class="overflow-hidden rounded-2xl border border-border bg-card px-1"
          [attr.aria-label]="i18n.t('admin.organizations.title')"
        >
          @for (org of visibleOrganizations(); track org.id) {
            <li class="border-b border-border last:border-b-0">
              <app-fila-de-lista
                [titulo]="org.name"
                [detalle]="org.slug + ' · ' + org.baseCurrency"
                icono="organization"
                (abierta)="detalleId.set(org.id)"
              >
                <fin-chip-estado [tono]="store.isOrganizationActive(org) ? 'exito' : 'neutro'">
                  {{
                    store.isDefaultOrganization(org)
                      ? i18n.t('admin.organizations.defaultBadge')
                      : i18n.t(
                          store.isOrganizationActive(org)
                            ? 'admin.users.state.active'
                            : 'admin.organizations.inactiveBadge'
                        )
                  }}
                </fin-chip-estado>
                <small class="text-xs text-muted-foreground">
                  {{ i18n.t('admin.organizations.memberCount', { count: org.memberCount }) }}
                </small>
              </app-fila-de-lista>
            </li>
          }
        </ul>
      </section>
      <fin-hoja
        [abierta]="!!detalle()"
        (abiertaChange)="!$event && detalleId.set(null)"
        [titulo]="detalle()?.name ?? ''"
      >
        @if (detalle(); as org) {
          <div class="flex min-w-0 flex-col gap-4" data-slot="detalle-movil-organizations">
            <dl class="grid grid-cols-2 gap-3 text-sm">
              <div class="min-w-0">
                <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.organizations.column.currency') }}</dt>
                <dd class="font-medium">{{ org.baseCurrency }}</dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.organizations.column.members') }}</dt>
                <dd class="font-medium">{{ org.memberCount }}</dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.organizations.column.roles') }}</dt>
                <dd class="font-medium">{{ store.roleCountOf(org.id) }}</dd>
              </div>
            </dl>
            @if (caps.allows(P.administracion.organizaciones.editar)) {
              <fin-option-row
                class="rounded-xl border border-border"
                [label]="i18n.t('admin.organizations.column.active')"
                [checked]="store.isOrganizationActive(org)"
                [disabled]="store.isDefaultOrganization(org)"
                (toggled)="store.setOrganizationActive(org, $event)"
              />
            }
            <div class="flex flex-col gap-2">
              @if (canMakeDefault(org) && !store.isDefaultOrganization(org)) {
                <button hlmBtn variant="outline" class="min-h-11" (click)="store.setDefaultOrganization(org)">
                  {{ i18n.t('admin.organizations.makeDefault') }}
                </button>
              }
              <button hlmBtn class="min-h-11" (click)="gestionarDesdeDetalle(org)">
                {{ i18n.t('admin.organizations.manage') }}
              </button>
              @if (canDelete(org)) {
                <button hlmBtn variant="destructive" class="min-h-11" (click)="borrarDesdeDetalle(org)">
                  <fin-icon name="trash" /> {{ i18n.t('admin.organizations.delete.action', { name: org.name }) }}
                </button>
              }
            </div>
          </div>
        }
      </fin-hoja>
    } @else {
      <app-admin-panel
        [title]="i18n.t('admin.organizations.title')"
        [subtitle]="i18n.t('admin.organizations.subtitle')"
        [fullWidthActions]="true"
      >
        <div panelActions class="ml-auto flex flex-wrap items-center gap-2">
          @if (canConsolidate()) {
            <button hlmBtn variant="outline" (click)="confirmingConsolidation.set(true)">
              <fin-icon name="layers" /> {{ i18n.t('admin.organizations.consolidate.action') }}
            </button>
          }
          <label class="flex items-center gap-2 text-xs text-muted-foreground">
            <hlm-switch
              [checked]="showArchived()"
              [aria-label]="i18n.t('admin.organizations.showArchived')"
              (checkedChange)="showArchived.set($event)"
            />
            {{ i18n.t('admin.organizations.showArchived') }}
          </label>
          @if (caps.allows(P.administracion.organizaciones.crear)) {
            <button hlmBtn (click)="creating.set(true)">
              <fin-icon name="plus" /> {{ i18n.t('admin.organizations.actions.create') }}
            </button>
          }
        </div>
        <app-admin-grid [cargando]="store.loading()" [hayDatos]="store.organizations().length > 0" [columnas]="4">
          <fin-table
            [columns]="columns()"
            [rows]="rows()"
            [selectable]="false"
            [pageSize]="15"
            [tableLabel]="i18n.t('admin.organizations.title')"
          >
            <ng-template finCell="organization" let-row>
              <div class="flex items-center gap-3">
                <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                  <fin-icon name="organization" />
                </span>
                <span class="flex min-w-0 flex-col">
                  <b class="text-sm">{{ row.raw.name }}</b>
                  <small class="text-xs text-muted-foreground">{{ row.raw.slug }}</small>
                </span>
              </div>
            </ng-template>
            <ng-template finCell="default" let-row>
              @if (store.isDefaultOrganization(row.raw)) {
                <span hlmBadge>{{ i18n.t('admin.organizations.defaultBadge') }}</span>
              } @else if (canMakeDefault(row.raw)) {
                <button hlmBtn variant="ghost" size="sm" (click)="store.setDefaultOrganization(row.raw)">
                  {{ i18n.t('admin.organizations.makeDefault') }}
                </button>
              }
            </ng-template>
            <ng-template finCell="active" let-row>
              <span class="flex items-center gap-2">
                @if (caps.allows(P.administracion.organizaciones.editar)) {
                  <hlm-switch
                    [checked]="store.isOrganizationActive(row.raw)"
                    [disabled]="store.isDefaultOrganization(row.raw)"
                    [aria-label]="i18n.t('admin.organizations.activeToggle', { name: row.raw.name })"
                    (checkedChange)="store.setOrganizationActive(row.raw, $event)"
                  />
                }
                <span class="text-xs text-muted-foreground">{{ row.active }}</span>
              </span>
            </ng-template>
            <ng-template finCell="actions" let-row>
              <span class="inline-flex items-center gap-2">
                @if (canDelete(row.raw)) {
                  <button
                    hlmBtn
                    variant="ghost"
                    size="icon-sm"
                    type="button"
                    class="text-destructive"
                    [attr.aria-label]="i18n.t('admin.organizations.delete.action', { name: row.raw.name })"
                    [attr.title]="i18n.t('admin.organizations.delete.action', { name: row.raw.name })"
                    (click)="deleting.set(row.raw)"
                  >
                    <fin-icon name="trash" />
                  </button>
                }
                <button hlmBtn variant="outline" size="sm" (click)="managingId.set(row.raw.id)">
                  {{ i18n.t('admin.organizations.manage') }}
                </button>
              </span>
            </ng-template>
          </fin-table>
        </app-admin-grid>
      </app-admin-panel>
    }

    <app-organization-sheet [organization]="managing()" (closed)="managingId.set(null)" />
    <fin-sheet-panel
      [open]="creating()"
      [title]="i18n.t('admin.organizations.actions.create')"
      [subtitle]="i18n.t('admin.organizations.drawer.subtitle')"
      [footer]="true"
      (closed)="creating.set(false)"
    >
      <label hlmLabel class="flex items-start flex-col gap-1.5">
        {{ i18n.t('admin.organizations.drawer.nameLabel') }}
        <input hlmInput [ngModel]="name()" (ngModelChange)="name.set($event)" />
      </label>
      <label hlmLabel class="flex items-start flex-col gap-1.5">
        {{ i18n.t('admin.organizations.drawer.currencyLabel') }}
        <fin-select
          name="moneda"
          [ngModel]="currency()"
          (ngModelChange)="currency.set($event)"
          [options]="currencyOptions()"
          [ariaLabel]="i18n.t('admin.organizations.drawer.currencyLabel')"
        />
        @if (!monedaValida()) {
          <small class="text-destructive" role="alert">{{ i18n.t('admin.organizations.error.currencyInvalid') }}</small>
        }
      </label>
      <div sheetFooter class="flex gap-2">
        <button hlmBtn variant="outline" (click)="creating.set(false)">
          <fin-icon name="close" /> {{ i18n.t('admin.common.cancel') }}
        </button>
        <button hlmBtn [disabled]="saving() || !name().trim() || !monedaValida()" (click)="create()">
          <fin-icon name="check" /> {{ i18n.t('admin.roles.drawer.save') }}
        </button>
      </div>
    </fin-sheet-panel>
  `,
})
export class OrganizationsTabComponent {
  readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  readonly i18n = inject(I18nService);
  readonly caps = inject(CAPABILITIES);
  private readonly app = inject(AppStore);
  readonly pantalla = inject(Pantalla);
  readonly P = P;

  readonly detalleId = signal<string | null>(null);
  readonly detalle = computed<ApiAdminOrganization | null>(
    () => this.store.organizations().find((org) => org.id === this.detalleId()) ?? null,
  );
  readonly creating = signal(false);
  readonly showArchived = signal(false);
  readonly deleting = signal<ApiAdminOrganization | null>(null);
  readonly confirmingConsolidation = signal(false);
  readonly search = signal('');
  readonly name = signal('');
  readonly currency = signal('COP');
  readonly currencyOptions = computed<readonly UiOption[]>(() =>
    this.app.currencyCatalog().map((moneda) => ({ value: moneda.code, label: moneda.code })),
  );
  readonly monedaValida = computed(() => CODIGO_DE_MONEDA.test(this.currency().trim().toUpperCase()));
  readonly saving = signal(false);
  readonly managingId = signal<string | null>(null);
  readonly managing = computed<ApiAdminOrganization | null>(
    () => this.store.organizations().find((org) => org.id === this.managingId()) ?? null,
  );

  readonly visibleOrganizations = computed(() =>
    this.store.organizations().filter((org) => this.showArchived() || this.store.isOrganizationActive(org)),
  );

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'organization', label: this.i18n.t('admin.organizations.column.organization') },
    { key: 'currency', label: this.i18n.t('admin.organizations.column.currency'), facet: true, hidden: true },
    { key: 'members', label: this.i18n.t('admin.organizations.column.members') },
    { key: 'roles', label: this.i18n.t('admin.organizations.column.roles'), essential: false, hidden: true },
    { key: 'default', label: this.i18n.t('admin.organizations.column.default'), sortKey: 'defaultSort' },
    { key: 'active', label: this.i18n.t('admin.organizations.column.active'), facet: true },
    { key: 'actions', label: this.i18n.t('admin.common.actions'), sortable: false, hideable: false },
  ]);

  readonly rows = computed(() =>
    this.visibleOrganizations().map((org) => ({
      id: org.id,
      organization: `${org.name} ${org.slug}`,
      currency: org.baseCurrency,
      members: org.memberCount,
      roles: this.store.roleCountOf(org.id),
      default: this.store.isDefaultOrganization(org) ? this.i18n.t('admin.organizations.defaultBadge') : '',
      defaultSort: this.store.isDefaultOrganization(org) ? '0' : '1',
      active: this.store.isOrganizationActive(org)
        ? this.i18n.t('admin.users.state.active')
        : this.i18n.t('admin.organizations.inactiveBadge'),
      raw: org,
    })),
  );

  readonly canConsolidate = computed(
    () =>
      this.caps.allows(P.administracion.organizaciones.editar) &&
      this.store.organizations().length > 1 &&
      this.store.organizations().some((org) => org.isDefault),
  );

  gestionarDesdeDetalle(org: ApiAdminOrganization): void {
    this.detalleId.set(null);
    this.managingId.set(org.id);
  }

  borrarDesdeDetalle(org: ApiAdminOrganization): void {
    this.detalleId.set(null);
    this.deleting.set(org);
  }

  canDelete(org: ApiAdminOrganization): boolean {
    return this.caps.allows(P.administracion.organizaciones.editar) && !org.isActive && !org.isDefault;
  }

  async confirmDelete(): Promise<void> {
    const organization = this.deleting();
    this.deleting.set(null);
    if (organization) await this.comandos.eliminarOrganizacion(organization);
  }

  async consolidate(): Promise<void> {
    this.confirmingConsolidation.set(false);
    await this.comandos.consolidarOrganizaciones();
  }

  canMakeDefault(org: ApiAdminOrganization): boolean {
    return this.caps.allows(P.administracion.organizaciones.editar) && this.store.isOrganizationActive(org);
  }

  async create(): Promise<void> {
    const currency = this.currency().trim().toUpperCase();
    if (!CODIGO_DE_MONEDA.test(currency)) {
      this.app.toast.set(this.i18n.t('admin.organizations.error.currencyInvalid'));
      return;
    }
    this.saving.set(true);
    try {
      await this.comandos.crearOrganizacion({ name: this.name().trim(), baseCurrency: currency });
      this.name.set('');
      this.creating.set(false);
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      this.app.toast.set(
        reason
          ? this.i18n.t('admin.toast.createOrganizationFailedReason', { reason })
          : this.i18n.t('admin.toast.createOrganizationFailed'),
      );
    } finally {
      this.saving.set(false);
    }
  }
}
