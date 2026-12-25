import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/modelo';
import { claseDeFlujo } from '@core/state';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { fechaCompleta } from '@shared/utils/fecha-corta';
import { IconComponent } from '@ui/icon/icon';
import { CalendarFachada, type EntradaDeAgenda } from '../../calendar.fachada';
import { ConfirmarRecurrenteComponent } from './confirmar-recurrente';
import { esOcurrenciaConfirmable } from '../../dominio/fecha-de-ocurrencia';

@Component({
  selector: 'app-obligaciones-de-calendario',
  imports: [
    HlmTooltip,
    HlmButton,
    ChipEstadoComponent,
    EmptyStateComponent,
    EncabezadoSeccionComponent,
    IconComponent,
    ConfirmarRecurrenteComponent,
  ],
  host: { class: 'block min-w-0' },
  templateUrl: './obligaciones-de-calendario.html',
})
export class ObligacionesDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected fechaVisible(iso: string): string {
    return fechaCompleta(iso, this.fachada.locale());
  }
  protected readonly P = P;
  protected readonly claseDeFlujo = claseDeFlujo;
  readonly entradas = input.required<readonly EntradaDeAgenda[]>();
  readonly titulo = input.required<string>();
  readonly tour = input.required<string>();
  readonly limite = input(8);
  readonly testidMas = input<string | null>(null);
  readonly textoVacio = input('');
  readonly tarjeta = input(false);
  readonly plegable = input(false);
  protected readonly abierto = signal(true);
  protected readonly ampliada = signal(false);
  protected readonly esConfirmable = esOcurrenciaConfirmable;
  protected readonly ocurrenciaAbierta = linkedSignal({
    source: this.entradas,
    computation: (): string | null => null,
  });

  protected alternarOcurrencia(clave: string): void {
    this.ocurrenciaAbierta.update((actual) => (actual === clave ? null : clave));
  }

  protected claseDeIcono(entrada: EntradaDeAgenda, clasicas: string): string {
    return this.tarjeta() ? this.fachada.presentacionDe(entrada).tono : clasicas;
  }
  protected nombreDeIcono(entrada: EntradaDeAgenda, clasico: string): string {
    return this.tarjeta() ? this.fachada.presentacionDe(entrada).icono : clasico;
  }
}
