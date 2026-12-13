import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { CeldaDescripcionComponent, CeldaImporteComponent } from '@shared/movements';
import { CategoryBadgeComponent } from '@ui/category-badge';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-tabla-explorar',
  imports: [
    CategoryBadgeComponent,
    CeldaDescripcionComponent,
    CeldaImporteComponent,
    DataTableComponent,
    FinTableCellDirective,
    HlmButton,
    IconComponent,
    RouterLink,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'tabla-explorar' },
  template: `
    @if (f.puedeVerRecientes()) {
      <section
        class="flex h-[max(30rem,calc(100dvh-14rem))] flex-col rounded-lg border border-border bg-card px-5 py-4"
      >
        <header class="mb-3.5 flex flex-wrap items-end justify-between gap-5">
          <h2 class="my-1 text-base">{{ f.i18n.t('dashboard.recent.title') }}</h2>
          @if (f.puedeVerMovimientos()) {
            <a
              hlmBtn
              variant="ghost"
              size="sm"
              class="rounded-lg text-primary"
              routerLink="/movements"
              [queryParams]="f.verTodosParams()"
              >{{ f.i18n.t('dashboard.recent.seeAll') }}<fin-icon name="next"
            /></a>
          }
        </header>
        <fin-table
          [columns]="f.columns()"
          [rows]="f.rows()"
          [pageSize]="f.filasDeMovimientosRecientes()"
          [tableLabel]="f.i18n.t('dashboard.recent.title')"
          recordarColumnas="inicio-recientes"
          (rowSelected)="f.inspect($event)"
        >
          <ng-template finCell="description" let-row>
            <fin-celda-descripcion
              [descripcion]="row.description"
              [categoria]="row.category"
              [icono]="row.categoryIcon"
              [color]="row.categoryColor"
            />
          </ng-template>
          <ng-template finCell="category" let-row><fin-category-badge [name]="row.category" /></ng-template>
          <ng-template finCell="amount" let-row>
            <fin-celda-importe [texto]="row.tipo === 'neutro' ? row.amount : row.amountAbs" [tipo]="row.tipo" />
          </ng-template>
        </fin-table>
      </section>
    }
  `,
})
export class InicioTablaExplorarComponent {
  readonly f = inject(DashboardFachada);
}
