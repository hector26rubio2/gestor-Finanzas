import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { afterNextRender, Component, computed, ElementRef, Injector, signal, inject, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { IconComponent } from '@ui/icon';
import { FieldComponent } from '@ui/field';
import { PlanningFachada } from '../../planning.fachada';
import { MontoInputDirective } from '@ui/monto-input';
import { NumericInputDirective } from '@ui/numeric-input';

@Component({
  selector: 'fin-deudas-del-plan',
  imports: [
    HlmTooltip,
    HlmSwitch,
    IconComponent,
    NumericInputDirective,
    MontoInputDirective,
    FormsModule,
    HlmButton,
    HlmCheckbox,
    HlmInput,
    FieldComponent,
  ],
  templateUrl: './deudas-del-plan.html',
  host: { style: 'display: contents' },
})
export class DeudasDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
  protected readonly abiertas = signal<ReadonlySet<string>>(new Set());
  protected readonly hipoteticasRecientes = computed(() => [...this.f.hipoteticas()].reverse());
  protected readonly formulario = signal(false);
  protected readonly nombre = signal('');
  protected readonly saldo = signal(0);
  protected readonly tasa = signal(0);
  protected readonly cuotas = signal(12);
  private readonly inyector = inject(Injector);
  private readonly nombreDeuda = viewChild<ElementRef<HTMLInputElement>>('nombreDeuda');
  private readonly agregar = viewChild<ElementRef<HTMLButtonElement>>('agregar');
  protected readonly puedeAgregar = computed(
    () =>
      Boolean(this.nombre().trim()) &&
      this.saldo() > 0 &&
      Number.isFinite(this.saldo()) &&
      Number.isFinite(this.tasa()) &&
      this.tasa() >= 0 &&
      Number.isInteger(this.cuotas()) &&
      this.cuotas() >= 1 &&
      this.cuotas() <= 360,
  );

  protected abrirFormulario(): void {
    this.nombre.set('');
    this.saldo.set(0);
    this.tasa.set(0);
    this.cuotas.set(12);
    this.formulario.set(true);
    afterNextRender(() => this.nombreDeuda()?.nativeElement.focus(), { injector: this.inyector });
  }

  protected cerrarFormulario(): void {
    this.formulario.set(false);
    afterNextRender(() => this.agregar()?.nativeElement.focus(), { injector: this.inyector });
  }

  protected guardarDeuda(): void {
    if (!this.puedeAgregar()) return;
    this.f.agregarDeuda({
      nombre: this.nombre(),
      saldo: this.saldo(),
      tasaMensual: this.tasa(),
      cuotas: this.cuotas(),
    });
    this.cerrarFormulario();
  }

  protected alternarAbierta(id: string): void {
    this.abiertas.update((actual) => {
      const siguiente = new Set(actual);
      if (!siguiente.delete(id)) siguiente.add(id);
      return siguiente;
    });
  }
}
