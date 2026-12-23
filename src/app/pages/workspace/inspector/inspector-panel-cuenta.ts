import { Pantalla } from '@ui/pantalla';
import { Component, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';
import { InspectorAbonoComponent } from './inspector-abono';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorFichaCuentaComponent } from './inspector-ficha-cuenta';
import { InspectorFichaGenericaComponent } from './inspector-ficha-generica';
import { InspectorRecientesComponent } from './inspector-recientes';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-panel-cuenta',
  imports: [
    InspectorAbonoComponent,
    InspectorAccionesComponent,
    InspectorFichaCuentaComponent,
    InspectorFichaGenericaComponent,
    InspectorRecientesComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './inspector-panel-cuenta.html',
  styles: `
    :host:has(app-inspector-ficha-cuenta[data-editando-extracto]) [data-lectura-cuenta] {
      display: none;
    }
  `,
})
export class InspectorPanelCuentaComponent {
  readonly ultra = input.required<boolean>();
  protected readonly f = inject(InspectorFachada);
  private readonly pantalla = inject(Pantalla);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  protected volverDelAbono(): void {
    const cuenta = this.f.selectedAccount()?.id;
    this.f.cardPaymentMode.set(false);
    if (!cuenta || this.pantalla.dispositivo() !== 'tableta') return;
    afterNextRender(
      () => {
        requestAnimationFrame(() => {
          const host = this.host.nativeElement;
          if (!host.isConnected || this.f.cardPaymentMode() || this.f.selectedAccount()?.id !== cuenta) return;
          host.querySelector<HTMLElement>('[data-tour=detalle-abonar]')?.focus({ preventScroll: true });
        });
      },
      { injector: this.injector },
    );
  }
}
