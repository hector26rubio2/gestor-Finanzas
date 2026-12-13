import { Component, inject } from '@angular/core';
import { SegmentedComponent } from '@ui/segmented';
import { PreferencesFachada } from '../../preferences.fachada';
@Component({
  selector: 'app-selector-de-tema',
  imports: [SegmentedComponent],
  host: { class: 'block min-w-0', 'data-slot': 'selector-de-tema' },
  template: `<fin-segmented
    data-tour="preferencias-modo"
    [value]="fachada.modoActual()"
    [options]="fachada.modoOptions()"
    [ariaLabel]="fachada.i18n.t('preferences.quick.theme')"
    (valueChange)="elegir($event)"
  />`,
})
export class SelectorDeTemaComponent {
  protected readonly fachada = inject(PreferencesFachada);
  elegir(valor: string): void {
    if (!this.fachada.can(this.fachada.P.preferencias.editar)) return;
    if (valor === 'light' || valor === 'dark' || valor === 'system') this.fachada.setTheme(valor);
  }
}
