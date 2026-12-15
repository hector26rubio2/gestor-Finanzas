import { Component, inject } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { SummaryFachada } from './summary.fachada';

@Component({
  selector: 'app-admin-summary-tab',
  imports: [
    HlmBadge,
    HlmButton,
    AdminGridComponent,
    AdminPanelComponent,
    DataTableComponent,
    FinTableCellDirective,
    IconComponent,
  ],
  providers: [SummaryFachada],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  template: `
    <section
      tabindex="0"
      role="region"
      [attr.aria-label]="f.i18n.t('kpi.grid.label')"
      class="grid grid-cols-2 gap-4 max-[599.98px]:gap-3 min-[600px]:max-[1279.98px]:grid-cols-6 xl:grid-cols-5"
    >
      @for (kpi of f.kpis(); track kpi.label) {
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
    </section>
    <section class="hidden grid-cols-3 gap-2 max-[599.98px]:grid">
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
    <section
      class="grid items-stretch gap-4 max-[599.98px]:hidden xl:grid-cols-2 min-[1600px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <app-admin-panel
        class="xl:col-span-2 min-[1600px]:col-span-1 min-[1600px]:row-span-2"
        [title]="f.i18n.t('admin.summary.users.title')"
        [subtitle]="f.i18n.t('admin.summary.users.subtitle')"
      >
        <button panelActions hlmBtn variant="outline" size="sm" (click)="f.irA('users')">
          {{ f.i18n.t('admin.summary.accessControl.manage') }}
        </button>
        <app-admin-grid class="h-[24rem]! min-[1600px]:h-[max(24rem,calc(100dvh-29rem))]!">
          <fin-table
            [columns]="f.userColumns()"
            [rows]="f.userRows()"
            [selectable]="false"
            [toolbar]="false"
            [pageSize]="10"
            [tableLabel]="f.i18n.t('admin.summary.users.title')"
          >
            <ng-template finCell="user" let-row>
              <div class="flex items-center gap-3">
                <span
                  class="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-primary"
                >
                  {{ f.labels.initials(row.raw.displayName) }}
                </span>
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
      <app-admin-panel
        [title]="f.i18n.t('admin.summary.organizations.title')"
        [subtitle]="f.i18n.t('admin.summary.organizations.subtitle')"
      >
        <button panelActions hlmBtn variant="outline" size="sm" (click)="f.irA('organizations')">
          {{ f.i18n.t('admin.summary.accessControl.manage') }}
        </button>
        <app-admin-grid class="h-[24rem]! min-[1600px]:h-[max(11rem,calc((100dvh-35rem)/2))]!">
          <fin-table
            [columns]="f.organizationColumns()"
            [rows]="f.organizationRows()"
            [selectable]="false"
            [toolbar]="false"
            [pageSize]="5"
            [tableLabel]="f.i18n.t('admin.summary.organizations.title')"
          >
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
      <app-admin-panel
        [title]="f.i18n.t('admin.summary.recentActivity.title')"
        [subtitle]="f.i18n.t('admin.summary.recentActivity.subtitle')"
      >
        <button panelActions hlmBtn variant="outline" size="sm" (click)="f.irA('audit')">
          {{ f.i18n.t('admin.summary.recentActivity.viewAudit') }}
        </button>
        <app-admin-grid class="h-[24rem]! min-[1600px]:h-[max(11rem,calc((100dvh-35rem)/2))]!">
          <fin-table
            [columns]="f.activityColumns()"
            [rows]="f.activityRows()"
            [selectable]="false"
            [toolbar]="false"
            [pageSize]="5"
            [tableLabel]="f.i18n.t('admin.summary.recentActivity.title')"
          >
            <ng-template finCell="trace" let-row>
              <code class="text-xs text-muted-foreground">{{ row.trace }}</code>
            </ng-template>
          </fin-table>
        </app-admin-grid>
      </app-admin-panel>
    </section>
  `,
})
export class SummaryTabComponent {
  readonly f = inject(SummaryFachada);
}
