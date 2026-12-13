import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { ApiAdminOrganization } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES, AppStore } from '@core/state';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { DataTableComponent, TableColumn, FinTableCellDirective } from '@ui/data-table';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminPieMovilComponent } from '@pages/admin/componentes/panel/admin-pie-movil';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { AdminListaMovilComponent, FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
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
    AdminBarraMovilComponent,
    AdminPieMovilComponent,
    HojaComponent,
    AdminGridComponent,
    AdminListaMovilComponent,
    AdminPanelComponent,
    DataTableComponent,
    FinTableCellDirective,
    IconComponent,
    OrganizationSheetComponent,
    SheetPanelComponent,
    ConfirmDialogComponent,
    UiSelectComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  templateUrl: './organizations-tab.html',
})
export class OrganizationsTabComponent {
  readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  readonly i18n = inject(I18nService);
  readonly caps = inject(CAPABILITIES);
  private readonly app = inject(AppStore);
  readonly P = P;

  readonly creating = signal(false);
  readonly showArchived = signal(false);
  readonly hojaDeFiltros = signal(false);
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
    { key: 'currency', label: this.i18n.t('admin.organizations.column.currency'), facet: true },
    { key: 'members', label: this.i18n.t('admin.organizations.column.members') },
    { key: 'roles', label: this.i18n.t('admin.organizations.column.roles'), essential: false },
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

  readonly filasMovil = computed<readonly FilaMovilAdmin[]>(() =>
    this.visibleOrganizations().map((org) => ({
      id: org.id,
      titulo: org.name,
      subtitulo: `${org.baseCurrency} · ${this.i18n.t('admin.organizations.memberCount', { count: org.memberCount })}`,
      identificador: org.slug,
      icono: 'organization',
      chip: this.store.isDefaultOrganization(org)
        ? this.i18n.t('admin.organizations.defaultBadge')
        : this.store.isOrganizationActive(org)
          ? this.i18n.t('admin.users.state.active')
          : this.i18n.t('admin.organizations.inactiveBadge'),
      tono: this.store.isOrganizationActive(org) ? 'exito' : 'neutro',
    })),
  );

  readonly canConsolidate = computed(
    () =>
      this.caps.allows(P.administracion.organizaciones.editar) &&
      this.store.organizations().length > 1 &&
      this.store.organizations().some((org) => org.isDefault),
  );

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
