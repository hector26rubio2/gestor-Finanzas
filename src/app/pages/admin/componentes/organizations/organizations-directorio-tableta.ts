import { FormsModule } from '@angular/forms';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { SearchFieldComponent } from '@ui/search-field';
import { UiSelectComponent } from '@ui/select';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { OrganizationsFachada } from './organizations.fachada';

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

@Component({
  selector: 'app-admin-organizations-directorio-tableta',
  imports: [
    FormsModule,
    HlmBadge,
    HlmButton,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuTrigger,
    HlmSwitch,
    HlmTooltip,
    IconComponent,
    PagerComponent,
    SearchFieldComponent,
    UiSelectComponent,
    ZonaDeCargaComponent,
  ],
  host: { class: '@container block min-w-0', 'data-slot': 'directorio-de-organizaciones-tableta' },
  template: `
    <div class="grid min-w-0 gap-3">
      <div class="flex min-w-0 items-end gap-2">
        <fin-search-field
          class="min-w-0 flex-1 [&_[data-slot=input-group]]:min-h-11"
          [placeholder]="f.i18n.t('admin.organizations.searchPlaceholder')"
          [value]="busqueda()"
          (valueChange)="busqueda.set($event)"
        />
        <button
          hlmBtn
          type="button"
          variant="outline"
          class="min-h-11 shrink-0"
          [attr.aria-expanded]="filtrosAbiertos()"
          aria-controls="filtros-organizaciones-tableta"
          (click)="filtrosAbiertos.update(alternar)"
        >
          <fin-icon name="filter" />
          {{ f.i18n.t('admin.filters.open') }}
          @if (filtrosActivos()) {
            <span hlmBadge variant="secondary">{{ filtrosActivos() }}</span>
          }
        </button>
      </div>
      <div
        id="filtros-organizaciones-tableta"
        data-slot="filtros-de-organizaciones-tableta"
        class="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border bg-muted/20 p-3"
        [hidden]="!filtrosAbiertos()"
        [class.hidden]="!filtrosAbiertos()"
      >
        <label class="flex min-h-11 items-center gap-2 text-sm">
          <hlm-switch
            [checked]="f.showArchived()"
            [aria-label]="f.i18n.t('admin.organizations.showArchived')"
            (checkedChange)="f.showArchived.set($event)"
          />
          <span>{{ f.i18n.t('admin.organizations.showArchived') }}</span>
        </label>
        <div class="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" class="text-sm">{{ f.i18n.t('admin.organizations.column.currency') }}</span>
          <fin-select
            class="w-32 [&_[data-slot=select-trigger]]:min-h-11"
            [ariaLabel]="f.i18n.t('admin.organizations.column.currency')"
            [options]="monedas()"
            [ngModel]="moneda()"
            (ngModelChange)="moneda.set($event)"
          />
        </div>
      </div>
      <fin-zona-de-carga [cargando]="f.cargando()" [hayDatos]="resultados().length > 0" [filas]="5">
        <p
          finVacio
          class="rounded-lg border border-dashed border-border px-4 py-7 text-center text-sm text-muted-foreground"
        >
          {{ f.i18n.t(busqueda().trim() || filtrosActivos() ? 'table.emptyFiltered' : 'table.empty') }}
        </p>
        <ul
          class="divide-y divide-border overflow-visible rounded-xl border border-border bg-card"
          [attr.aria-label]="f.i18n.t('admin.organizations.title')"
        >
          @for (fila of filas(); track fila.id) {
            @let org = fila.raw;
            <li
              class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2.5 @min-[40rem]:grid-cols-[minmax(0,1fr)_minmax(10.5rem,auto)_auto]"
              data-slot="fila-de-organizacion-tableta"
            >
              <div class="col-start-1 row-start-1 flex min-w-0 items-start gap-2.5">
                <span
                  aria-hidden="true"
                  class="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"
                >
                  <fin-icon name="organization" />
                </span>
                <div class="grid min-w-0 flex-1 gap-0.5">
                  <h3
                    class="text-sm leading-snug font-semibold [overflow-wrap:anywhere]"
                    data-slot="nombre-organizacion-tableta-fila"
                  >
                    {{ org.name }}
                  </h3>
                  <p
                    class="truncate text-xs text-muted-foreground"
                    data-slot="identificador-de-organizacion"
                    [hlmTooltip]="org.slug"
                  >
                    {{ org.slug }}
                  </p>
                </div>
              </div>
              <div
                class="col-start-1 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 ps-11.5 text-xs @min-[40rem]:col-start-2 @min-[40rem]:row-start-1 @min-[40rem]:ps-0"
              >
                <span class="font-semibold tabular-nums">{{ fila.currency }}</span>
                <span class="text-muted-foreground">{{
                  f.i18n.t('admin.organizations.memberCount', { count: fila.members })
                }}</span>
                <span class="text-muted-foreground"
                  >{{ f.i18n.t('admin.organizations.column.roles') }}: {{ fila.roles }}</span
                >
                <span hlmBadge [variant]="f.isActive(org) ? 'outline' : 'secondary'">{{ fila.active }}</span>
                @if (f.isDefault(org)) {
                  <span hlmBadge variant="secondary">{{ f.i18n.t('admin.organizations.defaultBadge') }}</span>
                }
              </div>
              <div
                class="col-start-2 row-span-2 row-start-1 flex shrink-0 items-center gap-1 @min-[40rem]:col-start-3 @min-[40rem]:row-span-1"
              >
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  class="min-h-11"
                  [attr.aria-label]="f.i18n.t('admin.organizations.manage') + ': ' + org.name"
                  (click)="f.managingId.set(org.id)"
                >
                  {{ f.i18n.t('admin.organizations.manage') }}
                </button>
                @if (f.puedeCambiarEstado()) {
                  <ng-template #acciones>
                    <div hlmDropdownMenu>
                      @if (!f.isDefault(org)) {
                        <button
                          hlmDropdownMenuItem
                          type="button"
                          class="min-h-11"
                          (triggered)="f.setActive(org, !f.isActive(org))"
                        >
                          {{
                            f.i18n.t(
                              f.isActive(org)
                                ? 'admin.organizations.action.archive'
                                : 'admin.organizations.action.activate'
                            )
                          }}
                        </button>
                      }
                      @if (!f.isDefault(org) && f.canMakeDefault(org)) {
                        <button hlmDropdownMenuItem type="button" class="min-h-11" (triggered)="f.setDefault(org)">
                          {{ f.i18n.t('admin.organizations.makeDefault') }}
                        </button>
                      }
                      @if (f.canDelete(org)) {
                        <button
                          hlmDropdownMenuItem
                          type="button"
                          class="min-h-11 text-destructive"
                          (triggered)="f.deleting.set(org)"
                        >
                          {{ f.i18n.t('admin.organizations.delete.confirm') }}
                        </button>
                      }
                    </div>
                  </ng-template>
                  @if (!f.isDefault(org)) {
                    <button
                      hlmBtn
                      variant="ghost"
                      size="icon"
                      type="button"
                      class="size-11 shrink-0"
                      [attr.aria-label]="f.i18n.t('admin.common.actions') + ': ' + org.name"
                      [hlmDropdownMenuTrigger]="acciones"
                      align="end"
                    >
                      <fin-icon name="more" />
                    </button>
                  } @else {
                    <span class="w-11" aria-hidden="true"></span>
                  }
                }
              </div>
            </li>
          }
        </ul>
      </fin-zona-de-carga>
      @if (resultados().length > tamano) {
        <fin-pager
          [page]="pagina()"
          [size]="tamano"
          [total]="resultados().length"
          (pageChange)="paginaElegida.set($event)"
        />
      }
    </div>
  `,
})
export class OrganizationsDirectorioTabletaComponent {
  protected readonly f = inject(OrganizationsFachada);
  protected readonly tamano = 8;
  protected readonly busqueda = signal('');
  protected readonly moneda = signal('');
  protected readonly filtrosAbiertos = signal(false);
  protected readonly alternar = (abierto: boolean): boolean => !abierto;
  protected readonly filtrosActivos = computed(() => Number(this.f.showArchived()) + Number(Boolean(this.moneda())));
  protected readonly monedas = computed(() => [
    { value: '', label: this.f.i18n.t('accounts.cards.allChip') },
    ...[...new Set(this.f.rows().map((fila) => fila.currency))].sort().map((value) => ({ value, label: value })),
  ]);
  protected readonly paginaElegida = linkedSignal({
    source: () => [this.busqueda(), this.f.showArchived(), this.moneda()],
    computation: () => 1,
  });
  protected readonly resultados = computed(() => {
    const terminos = normalizar(this.busqueda()).split(/\s+/).filter(Boolean);
    return this.f
      .rows()
      .filter(
        ({ raw: org }) =>
          (!this.moneda() || org.baseCurrency === this.moneda()) &&
          terminos.every((termino) => normalizar(org.name + ' ' + org.slug + ' ' + org.baseCurrency).includes(termino)),
      );
  });
  protected readonly pagina = computed(() =>
    Math.min(this.paginaElegida(), Math.max(1, Math.ceil(this.resultados().length / this.tamano))),
  );
  protected readonly filas = computed(() => {
    const inicio = (this.pagina() - 1) * this.tamano;
    return this.resultados().slice(inicio, inicio + this.tamano);
  });
}
