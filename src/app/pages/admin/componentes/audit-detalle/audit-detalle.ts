import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { AuditTrazaComponent } from '@pages/admin/componentes/audit-traza/audit-traza';
import { AuditFachada } from '@pages/admin/componentes/audit/audit.fachada';

@Component({
  selector: 'app-admin-audit-detalle',
  imports: [HlmButton, IconComponent, SheetPanelComponent, NgTemplateOutlet, AuditTrazaComponent],
  host: { class: 'contents' },
  templateUrl: './audit-detalle.html',
})
export class AuditDetalleComponent {
  readonly f = inject(AuditFachada);
  readonly enLinea = input(false);
  readonly actual = computed(() => (this.enLinea() ? this.f.seleccionEnLinea() : this.f.selected()));
}
