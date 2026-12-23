import { Component, ElementRef, afterRenderEffect, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import type { Account } from '@core/state';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import { UiSelectComponent } from '@ui/select';
import { AccountsFachada } from '../../accounts.fachada';
import { CuentasInactivasComponent } from '../cuentas-inactivas/cuentas-inactivas';
import { TarjetaDeCuentaComponent } from '../tarjeta-de-cuenta/tarjeta-de-cuenta';

@Component({
  selector: 'fin-selector-de-cuentas',
  imports: [
    FormsModule,
    CarruselPaginasComponent,
    PaginaDirective,
    UiSelectOrCreateComponent,
    UiSelectComponent,
    TarjetaDeCuentaComponent,
    CuentasInactivasComponent,
  ],
  host: { class: 'grid min-w-0 shrink-0 gap-2', 'data-tour': 'cuentas-tarjetas', 'data-slot': 'carrusel-de-cuentas' },
  templateUrl: './selector-de-cuentas.html',
})
export class SelectorDeCuentasComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly nombres = computed(() => this.fachada.elementosDelCarrusel().map((cuenta) => cuenta.name));
  readonly adaptable = input(false);
  readonly tarjetasPorVista = input<number | null>(null);
  readonly tarjetasCompactas = input(false);
  readonly barraTableta = input<'vertical' | 'horizontal' | null>(null);
  private readonly ancho = signal(0);
  protected readonly porVista = computed(
    () => this.tarjetasPorVista() ?? (this.adaptable() && this.ancho() < 500 ? 1 : 2),
  );
  protected readonly pagina = signal(0);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterRenderEffect((limpiar) => {
      if (!this.adaptable()) return;
      const host = this.host.nativeElement;
      const medir = () => this.ancho.set(host.clientWidth);
      medir();
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(medir);
      observador.observe(host);
      limpiar(() => observador.disconnect());
    });
  }
  protected readonly resultadoBuscado = signal('');
  protected readonly opcionesDeCuenta = computed(() =>
    this.fachada.elementosDelCarrusel().map((cuenta) => ({
      value: cuenta.id,
      label: cuenta.name,
      description: this.i18n.t('form.account.type.' + cuenta.type) + (cuenta.lastFour ? ' · ' + cuenta.lastFour : ''),
    })),
  );

  protected elegirResultado(id: string): void {
    this.resultadoBuscado.set(id);
    if (!id) return;
    const cuentas = this.fachada.elementosDelCarrusel();
    const indice = cuentas.findIndex((cuenta) => cuenta.id === id);
    if (indice < 0) return;
    this.fachada.elegirEnHorizontal(cuentas[indice]);
    this.pagina.set(Math.min(indice, Math.max(0, cuentas.length - this.porVista())));
  }

  protected cambiarTipo(tipo: 'all' | Account['type']): void {
    this.resultadoBuscado.set('');
    this.pagina.set(0);
    this.fachada.setAccountQuery('');
    this.fachada.setAccountType(tipo);
  }

  protected elegirTarjeta(cuenta: Account): void {
    if (this.resultadoBuscado() !== cuenta.id) this.resultadoBuscado.set('');
    this.fachada.elegirEnHorizontal(cuenta);
  }
}
