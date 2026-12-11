import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CategoryIconComponent } from '@ui/category-icon';
import { IconComponent } from '@ui/icon/icon';
import { ClaseDeMovimiento, presentacionDeClase } from './movimiento-presentacion';

@Component({
  selector: 'fin-icono-de-movimiento',
  imports: [CategoryIconComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @if (iconoDeCategoria(); as icono) {
      <span
        class="grid shrink-0 place-items-center text-lg"
        [class]="formaIcono()"
        [attr.data-clase]="clase()"
        [style.background]="fondo()"
        [style.color]="color()"
      >
        <fin-category-icon [icon]="icono" />
      </span>
    } @else {
      <span
        class="grid shrink-0 place-items-center text-lg"
        [attr.data-clase]="clase()"
        [class]="formaIcono() + ' ' + presentacion().tono"
      >
        <fin-icon [name]="presentacion().icono" />
      </span>
    }
  `,
})
export class IconoDeMovimientoComponent {
  readonly clase = input.required<ClaseDeMovimiento>();
  readonly icono = input<string | null>(null);
  readonly color = input<string | null>(null);
  readonly cuadrado = input(false);
  readonly grande = input(false);

  protected readonly iconoDeCategoria = computed(() =>
    this.clase() === 'ingreso' || this.clase() === 'gasto' ? this.icono() : null,
  );
  protected readonly formaIcono = computed(
    () => `${this.cuadrado() ? 'rounded-xl' : 'rounded-full'} ${this.grande() ? 'size-12' : 'size-10'}`,
  );
  protected readonly presentacion = computed(() => presentacionDeClase(this.clase()));
  protected readonly fondo = computed(() => {
    const color = this.color();
    return color ? `color-mix(in srgb, ${color} 16%, var(--surface))` : null;
  });
}
