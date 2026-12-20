import { AppStore } from '@core/state';
import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { AuditFachada } from '@pages/admin/componentes/audit/audit.fachada';

@Component({
  selector: 'app-admin-audit-traza',
  imports: [HlmButton, IconComponent],
  host: { class: 'contents' },
  templateUrl: './audit-traza.html',
})
export class AuditTrazaComponent {
  readonly f = inject(AuditFachada);
  private readonly app = inject(AppStore);
  private readonly formatoDeHora = computed(
    () =>
      new Intl.DateTimeFormat(this.app.preferences().locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        fractionalSecondDigits: 3,
      }),
  );

  momento(value: string): string {
    const fecha = new Date(value);
    return Number.isFinite(fecha.getTime()) ? this.formatoDeHora().format(fecha) : '—';
  }

  claveDeEstado(estado: string, eventos: number): string {
    if (estado !== 'completa') return 'admin.audit.timeline.' + estado;
    if (!eventos) return 'admin.audit.timeline.empty';
    if (eventos === 1) return 'admin.audit.timeline.single';
    return 'admin.audit.timeline.completa';
  }
}
