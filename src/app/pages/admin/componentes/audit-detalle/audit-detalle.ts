import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { AuditFachada } from '@pages/admin/componentes/audit/audit.fachada';

@Component({
  selector: 'app-admin-audit-detalle',
  imports: [HlmButton, IconComponent, SheetPanelComponent],
  host: { class: 'contents' },
  templateUrl: './audit-detalle.html',
})
export class AuditDetalleComponent {
  readonly f = inject(AuditFachada);
}
