import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { HojaComponent } from '@ui/hoja';
import { PagerComponent } from '@ui/pager';
import { SearchFieldComponent } from '@ui/search-field';
import { IconComponent } from '@ui/icon';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';

@Component({
  selector: 'app-admin-flags-tab',
  imports: [
    FormsModule,
    HlmBadge,
    HlmButton,
    HlmSwitch,
    HlmTableImports,
    AdminBarraMovilComponent,
    AdminPanelComponent,
    HojaComponent,
    PagerComponent,
    ZonaDeCargaComponent,
    SearchFieldComponent,
    IconComponent,
    UiSelectComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  templateUrl: './flags-tab.html',
})
export class FlagsTabComponent {
  readonly store = inject(AdminStore);
  readonly banderas = inject(AdminFlagsStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  private readonly caps = inject(CAPABILITIES);

  readonly search = signal('');
  readonly pagina = signal(1);
  readonly hojaDeFiltros = signal(false);
  readonly esqueleto = [0, 1, 2, 3, 4];
  readonly tamano = 10;
  readonly selectedOrganizationId = signal('');

  readonly organizationOptions = computed<readonly UiOption[]>(() => this.store.organizationOptions());
  readonly organizationId = computed(() => this.selectedOrganizationId() || this.store.organizations()[0]?.id || '');
  readonly canEdit = computed(() => this.caps.allows(P.administracion.banderas.editar));
  readonly organizationName = computed(
    () => this.store.organizations().find((org) => org.id === this.organizationId())?.name ?? '',
  );

  readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.banderas
      .platformFlags()
      .filter((flag) => !term || `${flag.key} ${this.labels.feature(flag.key)}`.toLowerCase().includes(term));
  });

  readonly paginaActual = computed(() => {
    const inicio =
      (Math.min(this.pagina(), Math.max(1, Math.ceil(this.rows().length / this.tamano))) - 1) * this.tamano;
    return this.rows().slice(inicio, inicio + this.tamano);
  });

  buscar(valor: string): void {
    this.search.set(valor);
    this.pagina.set(1);
  }

  constructor() {
    effect(() => {
      const id = this.organizationId();
      if (id) untracked(() => void this.banderas.cargarBanderasDe(id));
    });
  }

  sourceLabel(key: string): string {
    const source = this.banderas.organizationFlagsOf(this.organizationId())?.find((flag) => flag.key === key)?.source;
    return source ? this.i18n.t(`admin.organizations.flags.source.${source}`) : '';
  }
}
