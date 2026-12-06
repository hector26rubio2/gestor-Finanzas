import { Component, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { SegmentedComponent } from '@ui/segmented';
import { AdminFachada } from '@pages/admin/admin-fachada';
import { FichaUsuarioComponent, SeccionDeFicha } from './ficha-usuario';

@Component({
  selector: 'app-panel-de-ficha',
  imports: [FichaUsuarioComponent, SegmentedComponent],
  host: {
    class: 'flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4',
    role: 'complementary',
    '[attr.aria-label]': 'i18n.t("admin.ficha.title")',
    'data-slot': 'panel-de-ficha',
  },
  template: `
    @if (fachada.usuario(); as usuario) {
      <app-ficha-usuario [usuario]="usuario" [secciones]="[]" [cabecera]="true" />
      <fin-segmented
        [value]="seccion()"
        [options]="opciones()"
        [ariaLabel]="i18n.t('admin.ficha.title')"
        (valueChange)="seccion.set($any($event))"
      />
      <app-ficha-usuario [usuario]="usuario" [secciones]="[seccion()]" />
    } @else {
      <p class="p-6 text-center text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
    }
  `,
})
export class PanelDeFichaComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly seccion = signal<SeccionDeFicha>('datos');
  protected opciones() {
    return [
      { value: 'datos', label: this.i18n.t('admin.ficha.data') },
      { value: 'rol', label: this.i18n.t('admin.ficha.role') },
      { value: 'permisos', label: this.i18n.t('admin.ficha.permissions') },
    ];
  }
}
