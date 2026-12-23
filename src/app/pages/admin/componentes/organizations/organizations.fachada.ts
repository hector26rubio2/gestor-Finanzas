import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiAdminOrganization } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { TableColumn } from '@ui/data-table';
import { UiOption } from '@ui/select';
import { AdminStore } from '@pages/admin/admin.store';
import { FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminCommands } from '@pages/admin/stores/admin-commands';

const CODIGO_DE_MONEDA = /^[A-Z]{3}$/;
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

@Injectable()
export class OrganizationsFachada {
  private readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly app = inject(AppStore);
  readonly i18n = inject(I18nService);

  readonly creating = signal(false);
  readonly showArchived = signal(false);
  readonly hojaDeFiltros = signal(false);
  readonly busquedaMovil = signal('');
  readonly monedaMovil = signal('');
  readonly filtrosMovil = computed(() => Number(this.showArchived()) + Number(!!this.monedaMovil()));
  readonly monedasMovil = computed(() => [
    { value: '', label: this.i18n.t('accounts.cards.allChip') },
    ...[...new Set(this.store.organizations().map((org) => org.baseCurrency))]
      .sort()
      .map((value) => ({ value, label: value })),
  ]);
  readonly deleting = signal<ApiAdminOrganization | null>(null);
  readonly confirmingConsolidation = signal(false);
  readonly name = signal('');
  readonly currency = signal('COP');
  readonly saving = signal(false);
  readonly managingId = signal<string | null>(null);

  readonly cargando = this.store.loading;
  readonly hayOrganizaciones = computed(() => this.store.organizations().length > 0);
  readonly puedeCambiarEstado = computed(() => !this.caps.deOrganizacion() && this.puedeEditar());
  readonly puedeEditar = computed(() => this.caps.allows(P.administracion.organizaciones.editar));
  readonly puedeCrear = computed(() => this.caps.allows(P.administracion.organizaciones.crear));
  readonly currencyOptions = computed<readonly UiOption[]>(() =>
    this.app.currencyCatalog().map((moneda) => ({ value: moneda.code, label: moneda.code })),
  );
  readonly monedaValida = computed(() => CODIGO_DE_MONEDA.test(this.currency().trim().toUpperCase()));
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
    this.visibleOrganizations()
      .filter(
        (org) =>
          (!this.monedaMovil() || org.baseCurrency === this.monedaMovil()) &&
          normalizar(`${org.name} ${org.slug}`).includes(normalizar(this.busquedaMovil())),
      )
      .map((org) => ({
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
      this.puedeCambiarEstado() &&
      this.store.organizations().length > 1 &&
      this.store.organizations().some((org) => org.isDefault),
  );

  isDefault(org: ApiAdminOrganization): boolean {
    return this.store.isDefaultOrganization(org);
  }

  isActive(org: ApiAdminOrganization): boolean {
    return this.store.isOrganizationActive(org);
  }

  setActive(org: ApiAdminOrganization, value: boolean): void {
    this.store.setOrganizationActive(org, value);
  }

  setDefault(org: ApiAdminOrganization): void {
    this.store.setDefaultOrganization(org);
  }

  canDelete(org: ApiAdminOrganization): boolean {
    return this.puedeCambiarEstado() && !org.isActive && !org.isDefault;
  }

  canMakeDefault(org: ApiAdminOrganization): boolean {
    return this.puedeCambiarEstado() && this.store.isOrganizationActive(org);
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
