import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { IconComponent } from '@ui/icon';
import { FichaUsuarioFachada } from '@pages/admin/componentes/ficha-usuario/ficha-usuario.fachada';

@Component({
  selector: 'app-ficha-permisos',
  imports: [HlmTooltip, IconComponent, NgTemplateOutlet],
  host: { class: 'contents' },
  templateUrl: './ficha-permisos.html',
})
export class FichaPermisosComponent {
  readonly f = inject(FichaUsuarioFachada);
  readonly plegable = input(false);
  readonly organizacionActual = input(false);
  protected readonly grupos = computed(() =>
    this.organizacionActual() ? this.f.currentEffectiveGroups() : this.f.effectiveGroups(),
  );
}
