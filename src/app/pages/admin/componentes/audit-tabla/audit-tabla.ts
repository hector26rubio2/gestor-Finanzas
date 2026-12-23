import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { AuditFachada } from '@pages/admin/componentes/audit/audit.fachada';

@Component({
  selector: 'app-admin-audit-tabla',
  imports: [HlmTooltip, AdminGridComponent, DataTableComponent, FinTableCellDirective, HlmButton, IconComponent],
  host: { class: 'contents' },
  templateUrl: './audit-tabla.html',
})
export class AuditTablaComponent {
  readonly f = inject(AuditFachada);
  readonly enLinea = input(false);
  readonly pieExterno = input(false);
}
