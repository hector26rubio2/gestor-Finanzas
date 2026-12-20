import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { IconComponent } from '@ui/icon';
import { ApiAdminOrganization } from '@core/api';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { PagerComponent } from '@ui/pager';
import { OrganizationFilaMiembroComponent } from '@pages/admin/componentes/organization-fila-miembro/organization-fila-miembro';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';

@Component({
  selector: 'app-organization-miembros',
  imports: [
    FormsModule,
    HlmBadge,
    HlmButton,
    HlmInput,
    HlmLabel,
    IconComponent,
    NgTemplateOutlet,
    OrganizationFilaMiembroComponent,
    PagerComponent,
  ],
  host: {
    'data-slot': 'miembros',
    class: 'flex min-w-0 flex-col gap-3',
    '[class]': "inline() ? 'min-h-0 py-3' : 'py-5'",
  },
  templateUrl: './organization-miembros.html',
})
export class OrganizationMiembrosComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly org = input.required<ApiAdminOrganization>();
  readonly inline = input(false);
  private readonly injector = inject(Injector);
  private readonly entradaDeAlta = viewChild<ElementRef<HTMLInputElement>>('entradaDeAlta');
  protected readonly mostrandoAlta = linkedSignal<string, boolean>({
    source: computed(() => this.org().id),
    computation: () => false,
  });

  alternarAlta(): void {
    this.mostrandoAlta.update((abierta) => !abierta);
    if (!this.mostrandoAlta()) {
      this.f.onQuery('');
      return;
    }
    afterNextRender(() => this.entradaDeAlta()?.nativeElement.focus(), { injector: this.injector });
  }

  buscarMiembros(texto: string): void {
    this.f.memberSearch.set(texto);
    if (this.inline()) this.f.memberPage.set(1);
  }
}
