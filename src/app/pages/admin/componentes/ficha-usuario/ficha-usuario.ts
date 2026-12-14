import { Component, effect, inject, input } from '@angular/core';
import { ApiAdminUser } from '@core/api';
import { FichaMovilComponent } from '@pages/admin/componentes/ficha-movil/ficha-movil';
import { FichaPermisosComponent } from '@pages/admin/componentes/ficha-permisos/ficha-permisos';
import { FichaRolesComponent } from '@pages/admin/componentes/ficha-roles/ficha-roles';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';
import { FichaUsuarioFachada } from './ficha-usuario.fachada';

@Component({
  selector: 'app-ficha-usuario',
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'ficha-usuario' },
  imports: [
    FormsModule,
    AdminFilaInterruptorComponent,
    FichaMovilComponent,
    FichaPermisosComponent,
    FichaRolesComponent,
    UiSelectComponent,
  ],
  providers: [FichaUsuarioFachada],
  templateUrl: './ficha-usuario.html',
})
export class FichaUsuarioComponent {
  readonly f = inject(FichaUsuarioFachada);
  readonly user = input.required<ApiAdminUser | null>({ alias: 'usuario' });
  readonly movil = input(false);

  constructor() {
    effect(() => this.f.user.set(this.user()));
  }
}
