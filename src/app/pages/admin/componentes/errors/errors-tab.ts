import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { HojaComponent } from '@ui/hoja';
import { PagerComponent } from '@ui/pager';
import { UiSelectComponent } from '@ui/select';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { AdminListaMovilComponent } from '@pages/admin/componentes/panel/admin-lista-movil';
import { ErrorsDetalleComponent } from '@pages/admin/componentes/errors-detalle/errors-detalle';
import { ErrorsFachada } from './errors.fachada';

@Component({
  selector: 'app-admin-errors-tab',
  imports: [
    FormsModule,
    HlmBadge,
    HlmButton,
    AdminBarraMovilComponent,
    AdminGridComponent,
    AdminListaMovilComponent,
    DataTableComponent,
    ErrorsDetalleComponent,
    FinTableCellDirective,
    HojaComponent,
    PagerComponent,
    UiSelectComponent,
  ],
  providers: [ErrorsFachada],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  templateUrl: './errors-tab.html',
})
export class ErrorsTabComponent {
  readonly f = inject(ErrorsFachada);
}
