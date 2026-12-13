import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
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
import { AdminBarraMovilComponent } from '@pages/admin/panel/admin-barra-movil';
import { AdminPanelComponent } from '@pages/admin/panel/admin-panel';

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
  template: `
    <app-admin-panel [title]="i18n.t('admin.flags.title')" [subtitle]="i18n.t('admin.flags.hierarchyNote')">
      <div panelActions class="flex flex-wrap items-center gap-2 max-[599.98px]:hidden">
        <fin-search-field
          data-tour="admin-banderas-buscar"
          class="w-64"
          [value]="search()"
          (valueChange)="buscar($event)"
          [placeholder]="i18n.t('admin.flags.searchPlaceholder')"
          [ariaLabel]="i18n.t('admin.flags.searchPlaceholder')"
        />
        <fin-select
          class="w-64"
          [ngModel]="organizationId()"
          (ngModelChange)="selectedOrganizationId.set($event)"
          [options]="organizationOptions()"
          [ariaLabel]="i18n.t('admin.flags.organizationAriaLabel')"
        />
      </div>
      <app-admin-barra-movil
        class="pb-2"
        [activos]="selectedOrganizationId() ? 1 : 0"
        (abrirFiltros)="hojaDeFiltros.set(true)"
      >
        <fin-search-field
          class="min-w-0 flex-1"
          [value]="search()"
          (valueChange)="buscar($event)"
          [placeholder]="i18n.t('admin.flags.searchPlaceholder')"
          [ariaLabel]="i18n.t('admin.flags.searchPlaceholder')"
        />
      </app-admin-barra-movil>
      <fin-hoja [(abierta)]="hojaDeFiltros" [titulo]="i18n.t('admin.filters.sheetTitle')">
        <div class="grid gap-3">
          <fin-select
            [ngModel]="organizationId()"
            (ngModelChange)="selectedOrganizationId.set($event)"
            [options]="organizationOptions()"
            [ariaLabel]="i18n.t('admin.flags.organizationAriaLabel')"
          />
          <button hlmBtn type="button" class="min-h-11" (click)="hojaDeFiltros.set(false)">
            {{ i18n.t('admin.filters.done') }}
          </button>
        </div>
      </fin-hoja>
      <div class="min-[1280px]:hidden">
        @if (store.loading()) {
          <ul class="divide-y divide-border" aria-busy="true">
            @for (n of esqueleto; track n) {
              <li class="flex min-h-14 items-center gap-3 px-4 py-2.5">
                <span class="size-10 shrink-0 animate-pulse rounded-lg bg-muted"></span>
                <span class="grid flex-1 gap-1.5">
                  <span class="h-3.5 w-2/3 animate-pulse rounded-md bg-muted"></span>
                  <span class="h-3 w-1/2 animate-pulse rounded-md bg-muted"></span>
                </span>
              </li>
            }
          </ul>
        } @else if (!paginaActual().length) {
          <p class="px-4 py-8 text-center text-sm text-muted-foreground">{{ i18n.t('table.empty') }}</p>
        } @else {
          <ul
            data-slot="lista-movil"
            class="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-card"
            [attr.aria-label]="i18n.t('admin.flags.title')"
          >
            @for (row of paginaActual(); track row.key) {
              <li class="flex flex-col gap-2 px-4 py-3">
                <div class="flex min-w-0 items-center gap-3">
                  <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                    <fin-icon name="flag" />
                  </span>
                  <span class="grid min-w-0 flex-1 gap-0.5">
                    <strong class="truncate text-sm font-semibold" [attr.title]="labels.feature(row.key)">{{
                      labels.feature(row.key)
                    }}</strong>
                    <small class="truncate font-mono text-xs text-muted-foreground" [attr.title]="row.key">{{
                      row.key
                    }}</small>
                  </span>
                </div>
                <div class="flex items-stretch gap-2" data-slot="interruptores-de-bandera">
                  <label
                    class="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 text-xs font-semibold"
                  >
                    <span class="truncate">{{ i18n.t('admin.flags.audience.global') }}</span>
                    <hlm-switch
                      [checked]="banderas.flagValue(row.key, null, null)"
                      [disabled]="!canEdit()"
                      [aria-label]="row.key + ' · ' + i18n.t('admin.flags.audience.global')"
                      (checkedChange)="banderas.setFlag(row.key, null, null, $event)"
                    />
                  </label>
                  @if (organizationId()) {
                    <label
                      class="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 text-xs font-semibold"
                    >
                      <span class="truncate" [attr.title]="organizationName()">{{
                        i18n.t('admin.flags.audience.inOrganization', { name: organizationName() })
                      }}</span>
                      <hlm-switch
                        [checked]="banderas.flagValue(row.key, organizationId(), null)"
                        [disabled]="!canEdit() || !banderas.globalFlagValue(row.key)"
                        [aria-label]="
                          row.key + ' · ' + i18n.t('admin.flags.audience.inOrganization', { name: organizationName() })
                        "
                        (checkedChange)="banderas.setFlag(row.key, organizationId(), null, $event)"
                      />
                    </label>
                  }
                </div>
                @if (organizationId()) {
                  <small class="truncate text-xs text-muted-foreground">
                    @if (!banderas.globalFlagValue(row.key)) {
                      {{ i18n.t('admin.flags.blockedByGlobal') }}
                    } @else {
                      {{ sourceLabel(row.key) }}
                    }
                  </small>
                }
              </li>
            }
          </ul>
        }
      </div>
      <fin-zona-de-carga
        class="max-[1279.98px]:hidden"
        tipo="tabla"
        [cargando]="store.loading()"
        [hayDatos]="banderas.flags().length > 0"
        [columnas]="4"
        [vacioEnContenido]="true"
      >
        <div data-tour="admin-banderas" hlmTableContainer>
          <table hlmTable [attr.aria-label]="i18n.t('admin.flags.title')">
            <thead hlmTHead class="bg-muted/40">
              <tr hlmTr>
                <th hlmTh class="h-11 px-5">{{ i18n.t('admin.flags.column.feature') }}</th>
                <th hlmTh class="w-56 px-4">{{ i18n.t('admin.flags.audience.global') }}</th>
                <th hlmTh class="w-72 px-4">
                  {{ i18n.t('admin.flags.audience.organization') }}
                  @if (organizationName()) {
                    <span class="font-normal text-muted-foreground">· {{ organizationName() }}</span>
                  }
                </th>
                <th hlmTh class="w-44 px-5">{{ i18n.t('admin.flags.column.updated') }}</th>
              </tr>
            </thead>
            <tbody hlmTBody>
              @for (row of paginaActual(); track row.key) {
                <tr hlmTr>
                  <td hlmTd class="px-5 py-3">
                    <div class="flex items-center gap-3">
                      <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                        <fin-icon name="flag" />
                      </span>
                      <span class="flex min-w-0 flex-col">
                        <b class="text-sm">{{ labels.feature(row.key) }}</b>
                        <small class="text-xs text-muted-foreground">{{ row.key }}</small>
                      </span>
                    </div>
                  </td>
                  <td hlmTd class="px-4">
                    <span class="flex items-center gap-2">
                      <hlm-switch
                        [checked]="banderas.flagValue(row.key, null, null)"
                        [disabled]="!canEdit()"
                        [aria-label]="row.key + ' · ' + i18n.t('admin.flags.audience.global')"
                        (checkedChange)="banderas.setFlag(row.key, null, null, $event)"
                      />
                      @if (banderas.flagChanged(row.key, null, null)) {
                        <span hlmBadge variant="secondary">{{ i18n.t('admin.common.unsaved') }}</span>
                      }
                    </span>
                  </td>
                  <td hlmTd class="px-4">
                    @if (organizationId()) {
                      <span class="flex items-center gap-2">
                        <hlm-switch
                          [checked]="banderas.flagValue(row.key, organizationId(), null)"
                          [disabled]="!canEdit() || !banderas.globalFlagValue(row.key)"
                          [aria-label]="row.key + ' · ' + organizationName()"
                          (checkedChange)="banderas.setFlag(row.key, organizationId(), null, $event)"
                        />
                        <span class="text-xs text-muted-foreground">
                          @if (!banderas.globalFlagValue(row.key)) {
                            <fin-icon name="warning" class="[--icon-size:13px]" />
                            {{ i18n.t('admin.flags.blockedByGlobal') }}
                          } @else {
                            {{ sourceLabel(row.key) }}
                          }
                        </span>
                        @if (banderas.flagChanged(row.key, organizationId(), null)) {
                          <span hlmBadge variant="secondary">{{ i18n.t('admin.common.unsaved') }}</span>
                        }
                      </span>
                    }
                  </td>
                  <td hlmTd class="px-5 text-muted-foreground">{{ labels.dateTime(row.updatedAt) }}</td>
                </tr>
              } @empty {
                <tr hlmTr>
                  <td hlmTd colspan="4" class="py-10 text-center text-muted-foreground">{{ i18n.t('table.empty') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </fin-zona-de-carga>
      <fin-pager
        [compactoEnMovil]="true"
        class="border-t border-border px-5 py-3"
        [page]="pagina()"
        [size]="tamano"
        [total]="rows().length"
        [summary]="i18n.t('admin.flags.countLabel', { count: rows().length })"
        (pageChange)="pagina.set($event)"
      />
    </app-admin-panel>
  `,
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
