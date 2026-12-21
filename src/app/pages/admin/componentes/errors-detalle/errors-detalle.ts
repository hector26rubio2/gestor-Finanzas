import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { EliminarErrorComponent } from '@pages/admin/componentes/limpiar-registros/eliminar-error';
import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiSelectComponent } from '@ui/select';
import { ErrorsFachada } from '@pages/admin/componentes/errors/errors.fachada';

@Component({
  selector: 'app-admin-errors-detalle',
  imports: [
    HlmTooltip,
    EliminarErrorComponent,
    FormsModule,
    HlmButton,
    HlmDialogImports,
    IconComponent,
    NgTemplateOutlet,
    SheetPanelComponent,
    UiSelectComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './errors-detalle.html',
})
export class ErrorsDetalleComponent {
  readonly f = inject(ErrorsFachada);
  readonly enLinea = input(false);
}
