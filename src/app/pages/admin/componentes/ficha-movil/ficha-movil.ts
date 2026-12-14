import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiAdminUser } from '@core/api';
import { IconComponent } from '@ui/icon';
import { UiSelectComponent } from '@ui/select';
import { FichaPermisosComponent } from '@pages/admin/componentes/ficha-permisos/ficha-permisos';
import { FichaRolesComponent } from '@pages/admin/componentes/ficha-roles/ficha-roles';
import { FichaUsuarioFachada } from '@pages/admin/componentes/ficha-usuario/ficha-usuario.fachada';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';

@Component({
  selector: 'app-ficha-movil',
  imports: [
    FormsModule,
    AdminFilaInterruptorComponent,
    FichaPermisosComponent,
    FichaRolesComponent,
    IconComponent,
    UiSelectComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './ficha-movil.html',
})
export class FichaMovilComponent {
  readonly f = inject(FichaUsuarioFachada);
  readonly u = input.required<ApiAdminUser>();
}
