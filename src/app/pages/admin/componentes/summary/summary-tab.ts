import { Component, inject, input } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { RielDeslizableComponent } from '@ui/riel-deslizable/riel-deslizable';
import { AvatarInicialesComponent } from '@ui/avatar';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { SummaryFachada } from './summary.fachada';

@Component({
  selector: 'app-admin-summary-tab',
  imports: [
    AvatarInicialesComponent,
    HlmBadge,
    HlmButton,
    AdminGridComponent,
    AdminPanelComponent,
    DataTableComponent,
    FinTableCellDirective,
    IconComponent,
    RielDeslizableComponent,
  ],
  providers: [SummaryFachada],
  styles: [
    `
      :host([data-resumen-tableta]) {
        container-name: resumen-admin;
        container-type: inline-size;
      }
      @container resumen-admin (min-width: 46rem) {
        [data-slot='admin-summary-breve-tableta']:has(> :nth-child(2)) {
          grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
        }
        [data-slot='admin-summary-breve-tableta']:has(> :nth-child(3)) > [data-slot='extracto-usuarios-tableta'] {
          grid-row: span 2;
        }
      }
      :host([data-distribucion='paralela']) {
        display: grid;
        grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
        grid-template-rows: auto minmax(0, 1fr) minmax(0, 1.4fr);
      }
      :host([data-distribucion='paralela'][data-compacto]) [data-slot='admin-summary-indicadores'] {
        grid-area: 1 / 1 / 2 / 3;
      }
      :host([data-distribucion='paralela'][data-compacto]) [data-slot='admin-summary-organizaciones'] {
        grid-area: 2 / 2 / 3 / 3;
      }
      :host([data-distribucion='paralela']) [data-slot='admin-summary-indicadores'] {
        grid-area: 1 / 1 / 2 / 2;
      }
      :host([data-distribucion='paralela']) [data-slot='admin-summary-paneles'] {
        display: contents;
      }
      :host([data-distribucion='paralela']) [data-slot='admin-summary-usuarios'] {
        grid-area: 2 / 1 / 4 / 2;
      }
      :host([data-distribucion='paralela']) [data-slot='admin-summary-organizaciones'] {
        grid-area: 1 / 2 / 3 / 3;
      }
      :host([data-distribucion='paralela']) [data-slot='admin-summary-actividad'] {
        grid-area: 3 / 2 / 4 / 3;
      }
      :host([data-distribucion='paralela'])
        [data-slot='admin-summary-paneles']:not(:has([data-slot='admin-summary-actividad']))
        [data-slot='admin-summary-organizaciones'],
      :host([data-distribucion='paralela'])
        [data-slot='admin-summary-paneles']:not(:has([data-slot='admin-summary-organizaciones']))
        [data-slot='admin-summary-actividad'] {
        grid-area: 1 / 2 / 4 / 3;
      }
      :host([data-distribucion='paralela'][data-compacto]) [data-slot='admin-summary-paneles']:has(> :only-child) > * {
        grid-area: 2 / 2 / 4 / 3;
      }
    `,
  ],
  host: {
    class: 'flex min-w-0 flex-col',
    '[attr.data-layout]': "ultrawide() ? 'ultrawide' : null",
    '[attr.data-compacto]': "compacto() ? '' : null",
    '[attr.data-resumen-tableta]': "tableta() ? '' : null",
    '[attr.data-distribucion]': "columnasParalelas() ? 'paralela' : null",
    '[style.grid-template-rows]':
      "columnasParalelas() && f.organizationRows().length <= 2 ? 'auto minmax(0,1fr) minmax(0,2fr)' : null",
    '[class.h-full]': 'ultrawide()',
    '[class.min-h-0]': 'ultrawide()',
    '[class.gap-3]': 'ultrawide()',
    '[class.gap-4]': '!ultrawide()',
  },
  template: `
    @if (tableta()) {
      <section
        data-slot="admin-summary-indicadores"
        class="min-w-0 rounded-xl border border-border bg-card"
        [attr.aria-label]="f.i18n.t('admin.tabs.summary')"
      >
        <fin-riel-deslizable [etiqueta]="f.i18n.t('admin.tabs.summary')">
          <dl data-slot="admin-resumen-compacto-tableta" class="flex min-w-0 flex-nowrap gap-2 p-1">
            @for (dato of f.kpis(); track dato.section) {
              <div
                class="grid flex-[1_0_10.75rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 rounded-lg border border-border bg-muted/35 px-3 py-2"
                [class]="dato.warn ? 'border-warning/35 bg-warning/10' : ''"
                data-slot="dato-resumen-tableta"
              >
                <dt class="min-w-0 text-sm font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">
                  {{ dato.label }}
                </dt>
                <dd
                  class="text-lg leading-none font-bold tabular-nums"
                  [class]="dato.warn ? 'text-warning' : 'text-primary'"
                >
                  {{ dato.value }}
                </dd>
                @if (dato.detail) {
                  <dd class="col-span-2 min-w-0 text-xs leading-snug text-muted-foreground [overflow-wrap:anywhere]">
                    {{ dato.detail }}
                  </dd>
                }
              </div>
            }
          </dl>
        </fin-riel-deslizable>
      </section>
    } @else {
      <section
        tabindex="0"
        data-slot="admin-summary-indicadores"
        role="region"
        [attr.aria-label]="f.i18n.t('kpi.grid.label')"
        class="grid shrink-0 grid-cols-2 gap-4 max-[599.98px]:gap-3 min-[600px]:max-[1279.98px]:grid-cols-6"
        [class]="ultrawide() ? 'gap-2! xl:grid-cols-[repeat(auto-fit,minmax(0,1fr))]' : 'xl:grid-cols-5'"
        [style.grid-template-columns]="columnasParalelas() ? 'repeat(' + maxIndicadores() + ', minmax(0,1fr))' : null"
      >
        @for (kpi of f.kpis(); track kpi.section) {
          @if (ultrawide()) {
            <article
              data-slot="admin-kpi-compacto"
              class="relative flex min-w-0 flex-col justify-center gap-0.5 overflow-hidden rounded-card border border-border bg-card px-2.5 py-1.5"
            >
              <span class="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span
                  class="grid size-6 shrink-0 place-items-center rounded-md"
                  [class]="kpi.warn ? 'bg-warning/15 text-warning' : 'bg-accent text-primary'"
                >
                  <fin-icon [name]="kpi.icon" class="[--icon-size:15px]" aria-hidden="true" />
                </span>
                <span class="min-w-0 break-words">{{ kpi.label }}</span>
              </span>
              <div class="flex min-w-0 items-baseline justify-between gap-2">
                <strong class="text-xl leading-none font-semibold tabular-nums">{{ kpi.value }}</strong>
                @if (kpi.detail) {
                  <small class="min-w-0 text-end text-xs leading-snug text-muted-foreground">
                    @if (kpi.proportion !== undefined) {
                      <b class="font-medium tabular-nums">{{ porcentaje(kpi.proportion) }} %</b
                      ><span aria-hidden="true"> · </span>
                    }
                    {{ kpi.detail }}
                  </small>
                }
              </div>
              @if (kpi.proportion !== undefined) {
                <span
                  class="absolute inset-x-0 bottom-0 h-0.5 bg-primary/15"
                  role="meter"
                  [attr.aria-label]="kpi.label + ': ' + kpi.detail"
                  [attr.aria-valuenow]="porcentaje(kpi.proportion)"
                  aria-valuemin="0"
                  aria-valuemax="100"
                >
                  <span class="block h-full bg-primary" [style.width.%]="kpi.proportion * 100"></span>
                </span>
              }
            </article>
          } @else {
            <article
              class="flex items-center gap-4 rounded-card border border-border bg-card px-5 py-4 min-[600px]:max-[1279.98px]:border-0 min-[600px]:max-[1279.98px]:shadow-card min-[600px]:max-[1279.98px]:col-span-2 min-[600px]:max-[1279.98px]:nth-[n+4]:col-span-3 max-[599.98px]:flex-col max-[599.98px]:items-start max-[599.98px]:gap-2 max-[599.98px]:px-3 max-[599.98px]:py-3 max-[599.98px]:last:odd:col-span-2"
            >
              <span
                class="grid size-11 shrink-0 place-items-center rounded-lg"
                [class]="kpi.warn ? 'bg-warning/15 text-warning' : 'bg-accent text-primary'"
              >
                <fin-icon [name]="kpi.icon" class="[--icon-size:22px]" />
              </span>
              <span class="flex min-w-0 flex-col">
                <span class="text-sm text-muted-foreground">{{ kpi.label }}</span>
                <strong class="text-2xl leading-tight font-semibold tabular-nums">{{ kpi.value }}</strong>
                <small class="text-xs text-muted-foreground">{{ kpi.detail }}</small>
              </span>
            </article>
          }
        }
      </section>
    }
    <section class="hidden grid-cols-3 gap-2 max-[599.98px]:grid" [hidden]="ultrawide()">
      <button
        hlmBtn
        variant="outline"
        class="h-auto min-h-20 flex-col gap-2 whitespace-normal px-2 py-3 text-xs"
        (click)="f.irA('users')"
      >
        <fin-icon name="people" class="text-primary [--icon-size:21px]" />{{ f.i18n.t('admin.tabs.users') }}
      </button>
      <button
        hlmBtn
        variant="outline"
        class="h-auto min-h-20 flex-col gap-2 whitespace-normal px-2 py-3 text-xs"
        (click)="f.irA('organizations')"
      >
        <fin-icon name="organization" class="text-primary [--icon-size:21px]" />{{
          f.i18n.t('admin.tabs.organizations')
        }}
      </button>
      <button
        hlmBtn
        variant="outline"
        class="h-auto min-h-20 flex-col gap-2 whitespace-normal px-2 py-3 text-xs"
        (click)="f.irA('audit')"
      >
        <fin-icon name="list" class="text-primary [--icon-size:21px]" />{{ f.i18n.t('admin.tabs.audit') }}
      </button>
    </section>
    @if (tableta()) {
      <section data-slot="admin-summary-breve-tableta" class="grid min-w-0 grid-cols-1 items-start gap-2.5">
        @if (f.puedeVer('users') && f.userRows().length) {
          <article
            data-slot="extracto-usuarios-tableta"
            class="min-w-0 rounded-xl border border-border bg-card px-3.5 py-2"
          >
            <header class="flex min-w-0 flex-wrap items-center justify-between gap-1">
              <h2 class="text-base font-semibold">{{ f.i18n.t('admin.tabs.users') }}</h2>
              <button
                hlmBtn
                size="sm"
                variant="ghost"
                type="button"
                class="min-h-11 text-primary"
                (click)="f.irA('users')"
              >
                {{ f.i18n.t('admin.summary.accessControl.manage') }}
              </button>
            </header>
            @for (fila of f.userRows().slice(0, 4); track fila.id) {
              <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-t border-border py-2 text-sm">
                <fin-avatar [nombre]="fila.raw.displayName" tamano="sm" />
                <strong class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ fila.raw.displayName }}</strong>
                <span hlmBadge [variant]="fila.raw.isActive ? 'secondary' : 'outline'">{{ fila.status }}</span>
              </div>
            }
          </article>
        }
        @if (f.puedeVer('organizations') && f.organizationRows().length) {
          <article
            data-slot="extracto-organizacion-tableta"
            class="min-w-0 rounded-xl border border-border bg-card px-3.5 py-2"
          >
            <header class="flex min-w-0 flex-wrap items-center justify-between gap-1">
              <h2 class="text-base font-semibold">{{ f.i18n.t('admin.tabs.organizations') }}</h2>
              <button
                hlmBtn
                size="sm"
                variant="ghost"
                type="button"
                class="min-h-11 text-primary"
                (click)="f.irA('organizations')"
              >
                {{ f.i18n.t('admin.summary.accessControl.manage') }}
              </button>
            </header>
            @for (fila of f.organizationRows().slice(0, 2); track fila.id) {
              <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-t border-border py-2 text-sm">
                <strong class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ fila.organization }}</strong>
                <span class="text-xs text-muted-foreground">{{
                  f.i18n.t('admin.organizations.memberCount', { count: fila.members })
                }}</span>
              </div>
            }
          </article>
        }
        @if (f.puedeVer('audit') && f.activityRows().length) {
          <article
            data-slot="extracto-actividad-tableta"
            class="min-w-0 rounded-xl border border-border bg-card px-3.5 py-2"
          >
            <header class="flex min-w-0 flex-wrap items-center justify-between gap-1">
              <h2 class="text-base font-semibold">{{ f.i18n.t('admin.summary.recentActivity.title') }}</h2>
              <button
                hlmBtn
                size="sm"
                variant="ghost"
                type="button"
                class="min-h-11 text-primary"
                (click)="f.irA('audit')"
              >
                {{ f.i18n.t('admin.summary.recentActivity.viewAudit') }}
              </button>
            </header>
            <ul class="divide-y divide-border border-t border-border">
              @for (fila of f.activityRows().slice(0, 4); track fila.id) {
                <li class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 py-2 text-sm">
                  <span class="min-w-0 font-medium [overflow-wrap:anywhere]">{{ fila.action }}</span>
                  <small class="text-xs text-muted-foreground">{{ fila.date }}</small>
                </li>
              }
            </ul>
          </article>
        }
      </section>
    } @else {
      <section
        data-slot="admin-summary-paneles"
        class="grid items-stretch gap-4 max-[599.98px]:hidden"
        [style.grid-template-rows]="
          ultrawide() &&
          f.puedeVer('users') &&
          f.puedeVer('organizations') &&
          f.puedeVer('audit') &&
          f.organizationRows().length <= 2
            ? 'minmax(10rem,min(12.5rem,45%)) minmax(0,1fr)'
            : null
        "
        [class]="
          ultrawide()
            ? f.puedeVer('users') && (f.puedeVer('organizations') || f.puedeVer('audit'))
              ? 'min-h-0 flex-1 grid-cols-[minmax(0,3fr)_minmax(0,2fr)] grid-rows-[repeat(2,minmax(11rem,1fr))] gap-3'
              : 'min-h-0 flex-1 grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] grid-rows-[minmax(11rem,1fr)] gap-3'
            : 'xl:grid-cols-2 min-[1600px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'
        "
      >
        @if (f.puedeVer('users')) {
          <app-admin-panel
            data-slot="admin-summary-usuarios"
            [class]="
              ultrawide() ? 'min-h-0 row-span-full' : 'xl:col-span-2 min-[1600px]:col-span-1 min-[1600px]:row-span-2'
            "
            [denseHeader]="ultrawide()"
            [title]="f.i18n.t('admin.summary.users.title')"
            [subtitle]="f.i18n.t('admin.summary.users.subtitle')"
          >
            @if (!ultrawide() || compacto()) {
              <button
                panelActions
                hlmBtn
                variant="outline"
                size="sm"
                [class]="compacto() ? 'h-7! px-2 pointer-coarse:h-11!' : ''"
                (click)="f.irA('users')"
              >
                {{ f.i18n.t('admin.summary.accessControl.manage') }}
              </button>
            }
            <app-admin-grid
              [class]="ultrawide() ? 'h-auto! flex-1' : 'h-[24rem]! min-[1600px]:h-[max(24rem,calc(100dvh-29rem))]!'"
            >
              <fin-table
                [class]="
                  compacto()
                    ? '[--alto-cabecera-tabla:2rem] [--alto-fila-tabla:2.15rem] [--espacio-fila-tabla:0.22rem] [&_footer_fin-select]:min-w-0! [&_footer_fin-select]:w-[3.4rem]! [&_footer_label]:gap-1! [&_footer_button]:h-7! [&_footer_button]:px-1.5! [&_footer_button]:pointer-coarse:h-11! [&_footer]:gap-x-1.5! [&_footer]:gap-y-0.5! [&_footer]:px-2! [&_th]:px-1.5! [&_td]:px-1.5! [&_td]:whitespace-normal! [&_td]:[overflow-wrap:anywhere] [&_th]:whitespace-normal! [&_th_button]:whitespace-normal! [&_th_button]:ms-0! [&_th_button]:px-0! [&_footer>div:last-child>button:first-child]:hidden [&_footer>div:last-child>button:last-child]:hidden'
                    : ''
                "
                [columns]="f.userColumns()"
                [rows]="f.userRows()"
                [selectable]="false"
                [toolbar]="false"
                [densa]="ultrawide() && !compacto()"
                [footerCompacto]="ultrawide()"
                [pageSize]="10"
                [tableLabel]="f.i18n.t('admin.summary.users.title')"
              >
                @if (ultrawide() && !compacto()) {
                  <button
                    finTableFooterActions
                    hlmBtn
                    variant="outline"
                    size="sm"
                    class="h-[32px] px-2.5 pointer-coarse:min-h-11"
                    (click)="f.irA('users')"
                  >
                    {{ f.i18n.t('admin.summary.accessControl.manage') }}
                  </button>
                }
                <ng-template finCell="user" let-row>
                  <div class="flex items-center gap-3">
                    <fin-avatar class="shrink-0" [nombre]="row.raw.displayName" />
                    <span class="flex min-w-0 flex-col">
                      <b class="truncate text-sm">{{ row.raw.displayName }}</b>
                      <small class="truncate text-xs text-muted-foreground">{{ row.raw.email }}</small>
                    </span>
                  </div>
                </ng-template>
                <ng-template finCell="status" let-row>
                  <span hlmBadge [variant]="row.raw.isActive ? 'secondary' : 'outline'">{{ row.status }}</span>
                </ng-template>
              </fin-table>
            </app-admin-grid>
          </app-admin-panel>
        }
        @if (f.puedeVer('organizations')) {
          <app-admin-panel
            data-slot="admin-summary-organizaciones"
            [class]="ultrawide() ? 'min-h-0' : ''"
            [class.row-span-full]="ultrawide() && !f.puedeVer('audit')"
            [denseHeader]="ultrawide()"
            [title]="f.i18n.t('admin.summary.organizations.title')"
            [subtitle]="f.i18n.t('admin.summary.organizations.subtitle')"
          >
            @if (!ultrawide() || compacto()) {
              <button
                panelActions
                hlmBtn
                variant="outline"
                size="sm"
                [class]="compacto() ? 'h-7! px-2 pointer-coarse:h-11!' : ''"
                (click)="f.irA('organizations')"
              >
                {{ f.i18n.t('admin.summary.accessControl.manage') }}
              </button>
            }
            <app-admin-grid
              [class]="
                ultrawide() ? 'h-auto! flex-1' : 'h-[24rem]! min-[1600px]:h-[max(11rem,calc((100dvh-35rem)/2))]!'
              "
            >
              <fin-table
                [class]="
                  compacto()
                    ? '[--alto-cabecera-tabla:2rem] [--alto-fila-tabla:2.15rem] [--espacio-fila-tabla:0.22rem] [&_footer_fin-select]:min-w-0! [&_footer_fin-select]:w-[3.4rem]! [&_footer_label]:gap-1! [&_footer_button]:h-7! [&_footer_button]:px-1.5! [&_footer_button]:pointer-coarse:h-11! [&_footer]:gap-x-1.5! [&_footer]:gap-y-0.5! [&_footer]:px-2! [&_th]:px-1.5! [&_td]:px-1.5! [&_td]:whitespace-normal! [&_td]:[overflow-wrap:anywhere] [&_th]:whitespace-normal! [&_th_button]:whitespace-normal! [&_th_button]:ms-0! [&_th_button]:px-0! [&_footer>div:last-child>button:first-child]:hidden [&_footer>div:last-child>button:last-child]:hidden'
                    : ''
                "
                [columns]="f.organizationColumns()"
                [rows]="f.organizationRows()"
                [selectable]="false"
                [toolbar]="false"
                [densa]="ultrawide() && !compacto()"
                [footerCompacto]="ultrawide()"
                [pageSize]="5"
                [tableLabel]="f.i18n.t('admin.summary.organizations.title')"
              >
                @if (ultrawide() && !compacto()) {
                  <button
                    finTableFooterActions
                    hlmBtn
                    variant="outline"
                    size="sm"
                    class="h-[32px] px-2.5 pointer-coarse:min-h-11"
                    (click)="f.irA('organizations')"
                  >
                    {{ f.i18n.t('admin.summary.accessControl.manage') }}
                  </button>
                }
                <ng-template finCell="organization" let-row>
                  <b class="text-sm">{{ row.raw.name }}</b>
                  @if (row.raw.isDefault) {
                    <span hlmBadge variant="secondary" class="ms-2">{{
                      f.i18n.t('admin.organizations.defaultBadge')
                    }}</span>
                  }
                </ng-template>
                <ng-template finCell="status" let-row>
                  <span hlmBadge [variant]="row.raw.isActive ? 'secondary' : 'outline'">{{ row.status }}</span>
                </ng-template>
              </fin-table>
            </app-admin-grid>
          </app-admin-panel>
        }
        @if (f.puedeVer('audit')) {
          <app-admin-panel
            data-slot="admin-summary-actividad"
            [class]="ultrawide() ? 'min-h-0' : ''"
            [class.row-span-full]="ultrawide() && !f.puedeVer('organizations')"
            [denseHeader]="ultrawide()"
            [title]="f.i18n.t('admin.summary.recentActivity.title')"
            [subtitle]="f.i18n.t('admin.summary.recentActivity.subtitle')"
          >
            @if (!ultrawide() || compacto()) {
              <button
                panelActions
                hlmBtn
                variant="outline"
                size="sm"
                [class]="compacto() ? 'h-7! px-2 pointer-coarse:h-11!' : ''"
                (click)="f.irA('audit')"
              >
                {{ f.i18n.t('admin.summary.recentActivity.viewAudit') }}
              </button>
            }
            <app-admin-grid
              [class]="
                ultrawide() ? 'h-auto! flex-1' : 'h-[24rem]! min-[1600px]:h-[max(11rem,calc((100dvh-35rem)/2))]!'
              "
            >
              <fin-table
                [class]="
                  compacto()
                    ? '[--alto-cabecera-tabla:2rem] [--alto-fila-tabla:2.15rem] [--espacio-fila-tabla:0.22rem] [&_footer_fin-select]:min-w-0! [&_footer_fin-select]:w-[3.4rem]! [&_footer_label]:gap-1! [&_footer_button]:h-7! [&_footer_button]:px-1.5! [&_footer_button]:pointer-coarse:h-11! [&_footer]:gap-x-1.5! [&_footer]:gap-y-0.5! [&_footer]:px-2! [&_th]:px-1.5! [&_td]:px-1.5! [&_td]:whitespace-normal! [&_td]:[overflow-wrap:anywhere] [&_th]:whitespace-normal! [&_th_button]:whitespace-normal! [&_th_button]:ms-0! [&_th_button]:px-0! [&_footer>div:last-child>button:first-child]:hidden [&_footer>div:last-child>button:last-child]:hidden'
                    : ''
                "
                [columns]="f.activityColumns()"
                [rows]="f.activityRows()"
                [selectable]="false"
                [toolbar]="false"
                [densa]="ultrawide() && !compacto()"
                [footerCompacto]="ultrawide()"
                [pageSize]="5"
                [tableLabel]="f.i18n.t('admin.summary.recentActivity.title')"
              >
                @if (ultrawide() && !compacto()) {
                  <button
                    finTableFooterActions
                    hlmBtn
                    variant="outline"
                    size="sm"
                    class="h-[32px] px-2.5 pointer-coarse:min-h-11"
                    (click)="f.irA('audit')"
                  >
                    {{ f.i18n.t('admin.summary.recentActivity.viewAudit') }}
                  </button>
                }
                <ng-template finCell="trace" let-row>
                  <code class="text-xs text-muted-foreground">{{ row.trace }}</code>
                </ng-template>
              </fin-table>
            </app-admin-grid>
          </app-admin-panel>
        }
      </section>
    }
  `,
})
export class SummaryTabComponent {
  readonly f = inject(SummaryFachada);
  readonly ultrawide = input(false);
  readonly compacto = input(false);
  readonly tableta = input(false);
  readonly columnasParalelas = () =>
    this.ultrawide() && this.f.puedeVer('users') && (this.f.puedeVer('organizations') || this.f.puedeVer('audit'));
  readonly porcentaje = (proporcion: number) => Math.round(proporcion * 100);
  readonly maxIndicadores = () => Math.max(1, this.f.kpis().length);
}
