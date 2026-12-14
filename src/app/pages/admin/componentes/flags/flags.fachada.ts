import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { UiOption } from '@ui/select';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';

@Injectable()
export class FlagsFachada {
  private readonly store = inject(AdminStore);
  private readonly banderas = inject(AdminFlagsStore);
  private readonly caps = inject(CAPABILITIES);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);

  readonly search = signal('');
  readonly pagina = signal(1);
  readonly hojaDeFiltros = signal(false);
  readonly esqueleto = [0, 1, 2, 3, 4];
  readonly tamano = 25;
  readonly selectedOrganizationId = this.store.organizacionId;

  readonly cargando = this.store.loading;
  readonly hayBanderas = computed(() => this.banderas.flags().length > 0);
  readonly organizationOptions = computed<readonly UiOption[]>(() => this.store.organizationOptions());
  readonly organizationId = computed(() => this.store.organizacionActual()?.id || '');
  readonly canEdit = computed(() => this.caps.allows(P.administracion.banderas.editar));
  readonly organizationName = computed(
    () => this.store.organizations().find((org) => org.id === this.organizationId())?.name ?? '',
  );

  readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    return this.banderas
      .platformFlags()
      .filter(
        (flag) =>
          !term ||
          `${flag.key} ${this.labels.feature(flag.key)} ${flag.key === 'import' ? 'importador importacion' : ''}`
            .toLowerCase()
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .includes(term),
      )
      .sort((a, b) => this.labels.feature(a.key).localeCompare(this.labels.feature(b.key)));
  });

  readonly paginaActual = computed(() => {
    const inicio =
      (Math.min(this.pagina(), Math.max(1, Math.ceil(this.rows().length / this.tamano))) - 1) * this.tamano;
    return this.rows().slice(inicio, inicio + this.tamano);
  });

  constructor() {
    effect(() => {
      const id = this.organizationId();
      if (id) untracked(() => void this.banderas.cargarBanderasDe(id));
    });
  }

  buscar(valor: string): void {
    this.search.set(valor);
    this.pagina.set(1);
  }

  flagValue(key: string, organizationId: string | null, userId: string | null): boolean {
    return this.banderas.flagValue(key, organizationId, userId);
  }

  globalFlagValue(key: string): boolean {
    return this.banderas.globalFlagValue(key);
  }

  flagChanged(key: string, organizationId: string | null, userId: string | null): boolean {
    return this.banderas.flagChanged(key, organizationId, userId);
  }

  setFlag(key: string, organizationId: string | null, userId: string | null, value: boolean): void {
    this.banderas.setFlag(key, organizationId, userId, value);
  }

  sourceLabel(key: string): string {
    const source = this.banderas.organizationFlagsOf(this.organizationId())?.find((flag) => flag.key === key)?.source;
    return source ? this.i18n.t(`admin.organizations.flags.source.${source}`) : '';
  }
}
