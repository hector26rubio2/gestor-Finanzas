import { Pantalla } from '@ui/pantalla';
import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminBotonFiltrosComponent } from '@pages/admin/componentes/panel/admin-boton-filtros';
import { AdminListaMovilComponent } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AuditDetalleComponent } from '@pages/admin/componentes/audit-detalle/audit-detalle';
import { AuditFiltrosComponent } from '@pages/admin/componentes/audit-filtros/audit-filtros';
import { AuditTablaComponent } from '@pages/admin/componentes/audit-tabla/audit-tabla';
import { AuditTrazaComponent } from '@pages/admin/componentes/audit-traza/audit-traza';
import { EliminarAuditoriaComponent } from '../limpiar-registros/eliminar-auditoria';
import { AuditFachada } from './audit.fachada';

@Component({
  selector: 'app-admin-audit-tab',
  imports: [
    AdminBarraMovilComponent,
    AdminBotonFiltrosComponent,
    AdminListaMovilComponent,
    AuditDetalleComponent,
    AuditFiltrosComponent,
    AuditTablaComponent,
    AuditTrazaComponent,
    EliminarAuditoriaComponent,
    HlmButton,
    HojaComponent,
    IconComponent,
    PagerComponent,
  ],
  providers: [AuditFachada],
  host: { class: 'flex min-h-0 min-w-0 flex-col gap-4', '[class.flex-1]': 'ultra()' },
  templateUrl: './audit-tab.html',
})
export class AuditTabComponent {
  private readonly pantalla = inject(Pantalla);
  readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  readonly ultra = computed(() => ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()));
  readonly f = inject(AuditFachada);
}
