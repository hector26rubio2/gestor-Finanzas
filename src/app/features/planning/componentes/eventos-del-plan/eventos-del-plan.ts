import { Component, ElementRef, Injector, afterNextRender, computed, inject, viewChildren } from '@angular/core';

import type { UiOption } from '@ui/select';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { FieldComponent } from '@ui/field';
import { addMonthsToIso } from '@core/utils';
import type { EventoDelEscenario } from '../../dominio/simulador-estado';
import { UiSelectComponent } from '@ui/select';
import { PlanningFachada } from '../../planning.fachada';
import { MontoInputDirective } from '@ui/monto-input';
import { NumericInputDirective } from '@ui/numeric-input';

@Component({
  selector: 'fin-eventos-del-plan',
  imports: [
    NumericInputDirective,
    MontoInputDirective,
    FormsModule,
    HlmButton,
    HlmInput,
    FieldComponent,
    UiSelectComponent,
  ],
  templateUrl: './eventos-del-plan.html',
  host: { style: 'display: contents' },
})
export class EventosDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
  private readonly injector = inject(Injector);
  private readonly filas = viewChildren<ElementRef<HTMLElement>>('filaEvento');

  protected agregar(tipo: 'abono' | 'tasa'): void {
    const previos = new Set(this.f.eventos().map((evento) => evento.id));
    this.f.agregarEvento(tipo, true);
    const nuevo = this.f.eventos().find((evento) => !previos.has(evento.id));
    if (!nuevo) return;
    afterNextRender(
      () => {
        const fila = this.filas().find((ref) => ref.nativeElement.dataset['evento'] === nuevo.id);
        fila?.nativeElement.querySelector<HTMLButtonElement>('[data-slot="select-trigger"]')?.focus();
      },
      { injector: this.injector },
    );
  }
  private readonly meses = computed(() => {
    const desde = this.f.hoy().slice(0, 7) + '-01';
    return Array.from({ length: 360 }, (_, i) => addMonthsToIso(desde, i).slice(0, 7)).filter(
      (m) => m >= this.f.mesInicialDePropuesta(),
    );
  });
  protected readonly opcionesDeAnio = computed(() =>
    [...new Set(this.meses().map((m) => m.slice(0, 4)))].map((value) => ({ value, label: value })),
  );
  protected fechaDeEvento(evento: EventoDelEscenario): string {
    return (
      evento.mesCalendario ??
      addMonthsToIso(this.f.hoy().slice(0, 7) + '-01', Math.max(evento.mes, this.f.desfaseDePropuesta())).slice(0, 7)
    );
  }
  protected opcionesDeMes(evento: EventoDelEscenario): UiOption[] {
    const anio = this.fechaDeEvento(evento).slice(0, 4);
    const f = new Intl.DateTimeFormat(this.f.locale(), { month: 'long', timeZone: 'UTC' });
    return this.meses()
      .filter((m) => m.startsWith(anio + '-'))
      .map((value) => ({ value, label: f.format(new Date(value + '-01T00:00:00Z')) }));
  }
  protected elegirAnio(evento: EventoDelEscenario, anio: string): void {
    const posible = anio + this.fechaDeEvento(evento).slice(4);
    const elegido = this.meses().find((m) => m === posible) ?? this.meses().find((m) => m.startsWith(anio + '-'));
    if (elegido) this.elegirMes(evento, elegido);
  }
  protected elegirMes(evento: EventoDelEscenario, mes: string): void {
    if (this.meses().includes(mes)) this.f.editarEvento(evento.id, { mesCalendario: mes });
  }
  protected fechaFueraDelPlan(evento: EventoDelEscenario): boolean {
    return !!evento.mesCalendario && !this.meses().includes(evento.mesCalendario);
  }
  protected fechaCompleta(evento: EventoDelEscenario): string {
    return new Intl.DateTimeFormat(this.f.locale(), {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(this.fechaDeEvento(evento) + '-01T00:00:00Z'));
  }
  readonly opcionesDeDeuda = computed<UiOption[]>(() =>
    this.f.deudasDelEscenario().map((d) => ({ value: d.id, label: d.nombre })),
  );
}
