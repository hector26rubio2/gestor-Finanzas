import { Component, inject, input } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { ApiAdminUser } from '@core/api';
import { FichaUsuarioFachada } from '@pages/admin/componentes/ficha-usuario/ficha-usuario.fachada';

@Component({
  selector: 'app-ficha-roles',
  imports: [HlmBadge],
  host: { class: 'contents' },
  templateUrl: './ficha-roles.html',
})
export class FichaRolesComponent {
  readonly f = inject(FichaUsuarioFachada);
  readonly u = input.required<ApiAdminUser>();
}
