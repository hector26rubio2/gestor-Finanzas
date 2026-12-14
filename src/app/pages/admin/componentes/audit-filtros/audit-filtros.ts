import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmLabel } from '@spartan-ng/helm/label';
import { DateFieldComponent } from '@ui/date-field';
import { UiSelectComponent } from '@ui/select';
import { AuditFachada } from '@pages/admin/componentes/audit/audit.fachada';

@Component({
  selector: 'app-admin-audit-filtros',
  imports: [FormsModule, HlmButton, HlmLabel, DateFieldComponent, UiSelectComponent],
  host: { class: 'contents' },
  templateUrl: './audit-filtros.html',
})
export class AuditFiltrosComponent {
  readonly f = inject(AuditFachada);
  readonly variante = input<'rejilla' | 'hoja'>('rejilla');
}
