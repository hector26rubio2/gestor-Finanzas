import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, effect, inject, input, signal, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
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
  host: {
    class: 'flex min-w-0 flex-col',
    '[class.gap-4]': '!ultrawide()',
    '[class.min-h-0]': 'ultrawide()',
    'data-slot': 'ficha-usuario',
  },
  imports: [
    HlmTooltip,
    FormsModule,
    HlmTabsImports,
    HlmButton,
    NgTemplateOutlet,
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
  readonly ultrawide = input(false);
  readonly actividad = input<TemplateRef<unknown> | null>(null);
  protected readonly pestana = signal('permisos');

  constructor() {
    effect(() => this.f.user.set(this.user()));
  }
}
