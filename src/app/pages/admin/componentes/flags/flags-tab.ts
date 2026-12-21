import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HojaComponent } from '@ui/hoja';
import { PagerComponent } from '@ui/pager';
import { SearchFieldComponent } from '@ui/search-field';
import { UiSelectComponent } from '@ui/select';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { FlagsListaMovilComponent } from '@pages/admin/componentes/flags-lista-movil/flags-lista-movil';
import { FlagsTablaComponent } from '@pages/admin/componentes/flags-tabla/flags-tabla';
import { AlcanceDeBanderaComponent } from './alcance-de-bandera';
import { FlagsFachada } from './flags.fachada';

@Component({
  selector: 'app-admin-flags-tab',
  imports: [
    FormsModule,
    HlmButton,
    AdminBarraMovilComponent,
    AdminPanelComponent,
    AlcanceDeBanderaComponent,
    FlagsListaMovilComponent,
    FlagsTablaComponent,
    HojaComponent,
    PagerComponent,
    SearchFieldComponent,
    UiSelectComponent,
  ],
  providers: [FlagsFachada],
  host: { class: 'flex min-w-0 flex-col gap-4 min-[1280px]:min-h-0 min-[1280px]:flex-1' },
  templateUrl: './flags-tab.html',
})
export class FlagsTabComponent {
  readonly f = inject(FlagsFachada);
}
