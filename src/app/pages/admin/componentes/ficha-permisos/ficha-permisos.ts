import { Component, inject } from '@angular/core';
import { IconComponent } from '@ui/icon';
import { FichaUsuarioFachada } from '@pages/admin/componentes/ficha-usuario/ficha-usuario.fachada';

@Component({
  selector: 'app-ficha-permisos',
  imports: [IconComponent],
  host: { class: 'contents' },
  templateUrl: './ficha-permisos.html',
})
export class FichaPermisosComponent {
  readonly f = inject(FichaUsuarioFachada);
}
