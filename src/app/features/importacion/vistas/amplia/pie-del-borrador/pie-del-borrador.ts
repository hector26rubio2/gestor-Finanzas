import { Component, computed, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';

export interface LoteEditable {
  indice: number;
  nombre: string;
}

@Component({
  selector: 'fin-pie-del-borrador',
  imports: [HlmButton],
  host: {
    'data-distribucion-amplia': '',
    style: 'display: contents; color: inherit; font-size: inherit',
  },
  templateUrl: './pie-del-borrador.html',
  styleUrls: ['../../../carga.css', '../../../carga-ultra.css', '../../../carga-detalle.css'],
})
export class PieDelBorrador {
  private readonly i18n = inject(I18nService);
  readonly mensaje = input.required<string>();
  readonly comprobante = input.required<string>();
  readonly cantidadDeLotes = input.required<number>();
  readonly lotesEditables = input.required<readonly LoteEditable[]>();
  readonly editando = input.required<boolean>();
  readonly ocupado = input.required<boolean>();
  readonly conVistaPrevia = input.required<boolean>();
  readonly hayPlan = input.required<boolean>();
  readonly planConfirmable = input.required<boolean>();
  readonly faltaPermiso = input.required<boolean>();
  readonly yaGuardado = input.required<boolean>();
  readonly estado = input.required<string>();

  readonly descargarComprobante = output<void>();
  readonly quitarUltimo = output<void>();
  readonly vaciar = output<void>();
  readonly editarLote = output<number>();
  readonly reintentarVistaPrevia = output<void>();
  readonly confirmar = output<void>();

  protected readonly puedeReintentar = computed(
    () => this.conVistaPrevia() && !!this.cantidadDeLotes() && !this.hayPlan() && !!this.mensaje() && !this.editando(),
  );
  protected readonly confirmacionBloqueada = computed(
    () =>
      !this.cantidadDeLotes() ||
      this.ocupado() ||
      this.editando() ||
      (this.conVistaPrevia() && !this.planConfirmable()),
  );

  protected t(clave: string, parametros?: Record<string, string | number>) {
    return this.i18n.t('carga.borrador.' + clave, parametros);
  }
}
