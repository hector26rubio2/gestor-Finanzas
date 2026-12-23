import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { Pantalla } from '@ui/pantalla';
import { UiOption } from '@ui/select';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';

@Injectable()
export class FlagsFachada {
  private readonly store = inject(AdminStore);
  private readonly banderas = inject(AdminFlagsStore);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly pantalla = inject(Pantalla);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);

  readonly search = signal('');
  readonly alcanceFiltro = signal('');
  readonly banderaEnRevision = signal<string | null>(null);
  readonly opcionesDeAlcance = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('admin.flags.ultra.all') },
    ...(!this.ambitoOrganizacion() ? [{ value: 'global-off', label: this.i18n.t('admin.flags.ultra.globalOff') }] : []),
    { value: 'org-on', label: this.i18n.t('admin.flags.ultra.orgOn') },
    ...(!this.ambitoOrganizacion() ? [{ value: 'user', label: this.i18n.t('admin.flags.ultra.withUser') }] : []),
  ]);
  readonly banderaSeleccionada = computed(() => {
    const key = this.banderaEnRevision();
    return this.rows().some((row) => row.key === key) ? key : null;
  });
  private readonly excepcionesPorBandera = computed(() => {
    const org = this.organizationId();
    const conteos = new Map<string, { activadas: number; desactivadas: number }>();
    if (!org) return conteos;
    for (const bandera of this.banderas.flags()) {
      if (bandera.organizationId !== org || !bandera.userId) continue;
      const actual = conteos.get(bandera.key) ?? { activadas: 0, desactivadas: 0 };
      if (bandera.isEnabled) actual.activadas++;
      else actual.desactivadas++;
      conteos.set(bandera.key, actual);
    }
    return conteos;
  });
  readonly reglasDeUsuario = computed(() => {
    const key = this.banderaSeleccionada();
    return (key ? this.excepcionesPorBandera().get(key) : undefined) ?? { activadas: 0, desactivadas: 0 };
  });
  readonly estadoPersonalizado = computed(() => this.reglasDeUsuario().activadas + this.reglasDeUsuario().desactivadas);
  readonly ultimaActualizacionGlobal = computed(() => {
    const global = this.banderas.platformFlags().find((flag) => flag.key === this.banderaSeleccionada());
    return this.fechaGuardada(global?.updatedAt);
  });
  readonly ultimaActualizacionDeOrganizacion = computed(() => {
    const id = this.organizationId();
    const key = this.banderaSeleccionada();
    const regla = this.banderas.flags().find((flag) => flag.key === key && flag.organizationId === id && !flag.userId);
    const efectiva = this.banderas.organizationFlagsOf(id)?.find((flag) => flag.key === key);
    return this.fechaGuardada(regla?.updatedAt ?? (efectiva?.source === 'organization' ? efectiva.updatedAt : null));
  });
  readonly organizacionCargada = computed(
    () => !!this.organizationId() && this.banderas.organizationFlagsOf(this.organizationId()) !== undefined,
  );
  readonly pagina = signal(1);
  readonly hojaDeFiltros = signal(false);
  readonly esqueleto = [0, 1, 2, 3, 4];
  readonly tamano = computed(() => (this.pantalla.dispositivo() === 'movil' ? 25 : 10));
  readonly selectedOrganizationId = this.store.organizacionId;

  readonly cargando = this.store.loading;
  readonly hayBanderas = computed(() => this.banderas.flags().length > 0);
  readonly organizationOptions = computed<readonly UiOption[]>(() => this.store.organizationOptions());
  readonly organizationId = computed(() => this.store.organizacionActual()?.id || '');
  readonly ambitoOrganizacion = this.caps.deOrganizacion;
  readonly canEdit = computed(() => this.caps.allows(P.administracion.banderas.editar));
  readonly organizationName = computed(
    () => this.store.organizations().find((org) => org.id === this.organizationId())?.name ?? '',
  );

  readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const filtro = this.alcanceFiltro();
    const id = this.organizationId();
    const fuente = this.ambitoOrganizacion()
      ? this.banderas.flags().filter((flag) => flag.organizationId === id && !flag.userId)
      : this.banderas.platformFlags();
    return fuente
      .filter(
        (flag) =>
          !term ||
          `${flag.key} ${this.labels.feature(flag.key)} ${flag.key === 'import' ? 'importador importacion' : ''}`
            .toLowerCase()
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .includes(term),
      )
      .filter(({ key }) => {
        if (filtro === 'global-off') return !this.globalFlagValue(key);
        if (filtro === 'org-on') return this.organizacionCargada() && this.flagValue(key, id, null);
        if (filtro === 'user') return this.excepcionesPorBandera().has(key);
        return true;
      })
      .sort((a, b) => this.labels.feature(a.key).localeCompare(this.labels.feature(b.key)));
  });

  readonly paginaVisible = computed(() =>
    Math.min(this.pagina(), Math.max(1, Math.ceil(this.rows().length / this.tamano()))),
  );
  readonly paginaActual = computed(() => {
    const tamano = this.tamano();
    const inicio = (this.paginaVisible() - 1) * tamano;
    return this.rows().slice(inicio, inicio + tamano);
  });

  constructor() {
    effect(() => {
      const id = this.organizationId();
      untracked(() => this.pagina.set(1));
      if (id) untracked(() => void this.banderas.cargarBanderasDe(id));
    });
  }

  buscar(valor: string): void {
    this.search.set(valor);
    this.pagina.set(1);
  }

  filtrarPorAlcance(valor: string): void {
    this.alcanceFiltro.set(valor);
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

  fechaDeFila(key: string, globalDate: string): string {
    const efectiva = this.banderas.organizationFlagsOf(this.organizationId())?.find((flag) => flag.key === key);
    return this.fechaGuardada(efectiva?.updatedAt ?? globalDate) ?? '—';
  }

  private fechaGuardada(fecha: string | null | undefined): string | null {
    return fecha && Date.parse(fecha) > 0 ? this.labels.dateTime(fecha) : null;
  }

  sourceLabel(key: string): string {
    const source = this.banderas.organizationFlagsOf(this.organizationId())?.find((flag) => flag.key === key)?.source;
    return source ? this.i18n.t(`admin.organizations.flags.source.${source}`) : '';
  }
}
