import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Pantalla } from '@ui/pantalla';
import { Component, computed, inject } from '@angular/core';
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
    HlmTooltip,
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
  host: { class: 'flex min-h-0 min-w-0 flex-col gap-4', '[class.flex-1]': 'ultra()' },
  templateUrl: './errors-tab.html',
})
export class ErrorsTabComponent {
  private readonly pantalla = inject(Pantalla);
  readonly ultra = computed(() => ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()));
  readonly f = inject(ErrorsFachada);
}
