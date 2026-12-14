import { Component, inject } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { AuditFachada } from '@pages/admin/componentes/audit/audit.fachada';

@Component({
  selector: 'app-admin-audit-traza',
  imports: [HlmBadge, HlmButton, IconComponent],
  host: { class: 'contents' },
  templateUrl: './audit-traza.html',
})
export class AuditTrazaComponent {
  readonly f = inject(AuditFachada);
}
