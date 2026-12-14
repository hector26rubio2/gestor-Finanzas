import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminListaMovilComponent } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AuditDetalleComponent } from '@pages/admin/componentes/audit-detalle/audit-detalle';
import { AuditFiltrosComponent } from '@pages/admin/componentes/audit-filtros/audit-filtros';
import { AuditTablaComponent } from '@pages/admin/componentes/audit-tabla/audit-tabla';
import { AuditTrazaComponent } from '@pages/admin/componentes/audit-traza/audit-traza';
import { AuditFachada } from './audit.fachada';

@Component({
  selector: 'app-admin-audit-tab',
  imports: [
    AdminBarraMovilComponent,
    AdminListaMovilComponent,
    AuditDetalleComponent,
    AuditFiltrosComponent,
    AuditTablaComponent,
    AuditTrazaComponent,
    HlmButton,
    HojaComponent,
    IconComponent,
    PagerComponent,
  ],
  providers: [AuditFachada],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  templateUrl: './audit-tab.html',
})
export class AuditTabComponent {
  readonly f = inject(AuditFachada);
}
