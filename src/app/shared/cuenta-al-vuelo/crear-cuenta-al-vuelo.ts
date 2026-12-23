import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { I18nService } from '@core/i18n';
import type { Account } from '@core/state';
import { IconComponent } from '@ui/icon/icon';
import { AccountFormComponent } from '../../features/account-form/account-form';
import type { PropuestaDeCuenta } from './propuesta-de-cuenta';

@Component({
  selector: 'fin-crear-cuenta-al-vuelo',
  imports: [HlmButton, HlmPopoverImports, IconComponent, AccountFormComponent],
  host: { style: 'display: contents' },
  template: `
    @if (propuesta(); as sugerencia) {
      @if (flotante()) {
        <hlm-popover
          align="end"
          [state]="abierto() ? 'open' : 'closed'"
          (stateChanged)="abierto.set($event === 'open')"
        >
          <button
            hlmPopoverTrigger
            hlmBtn
            type="button"
            variant="outline"
            size="icon"
            class="tactil:size-11"
            [attr.data-tour]="dataTour()"
            [attr.aria-label]="etiqueta()"
            aria-haspopup="dialog"
          >
            <fin-icon name="plus" />
          </button>
          <div
            *hlmPopoverPortal
            hlmPopoverContent
            class="flex max-h-[min(75dvh,36rem)] w-[min(33rem,calc(100vw-1.5rem))] flex-col overflow-hidden p-0"
            data-slot="cuenta-al-vuelo-flotante"
            [attr.aria-labelledby]="tituloFlotanteId()"
          >
            <div class="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-1">
              <h2 class="text-sm font-semibold" [id]="tituloFlotanteId()">{{ etiqueta() }}</h2>
              <button
                hlmBtn
                variant="ghost"
                type="button"
                class="size-11 shrink-0 p-0"
                data-slot="cerrar-cuenta-al-vuelo-flotante"
                [attr.aria-label]="i18n.t('form.actions.cancel')"
                (click)="cerrar()"
              >
                <fin-icon name="close" aria-hidden="true" />
              </button>
            </div>
            <fin-account-form
              class="block min-h-0 overflow-y-auto overscroll-contain px-4 py-3"
              modo="al-vuelo"
              [incrustada]="true"
              [tipoSugerido]="sugerencia.tipoSugerido"
              [monedaSugerida]="sugerencia.monedaSugerida"
              [tiposAdmitidos]="sugerencia.tipos"
              (creada)="alCrear($event)"
              (cancelada)="cerrar()"
            />
          </div>
        </hlm-popover>
      } @else {
        <button
          hlmBtn
          type="button"
          variant="outline"
          size="icon"
          [attr.data-tour]="dataTour()"
          [attr.aria-label]="etiqueta()"
          [attr.aria-haspopup]="'dialog'"
          [attr.aria-expanded]="abierto()"
          (click)="abierto.set(true)"
        >
          <fin-icon name="plus" />
        </button>
        @if (abierto()) {
          <fin-account-form
            modo="al-vuelo"
            [tipoSugerido]="sugerencia.tipoSugerido"
            [monedaSugerida]="sugerencia.monedaSugerida"
            [tiposAdmitidos]="sugerencia.tipos"
            (creada)="alCrear($event)"
            (cancelada)="cerrar()"
          />
        }
      }
    }
  `,
})
export class CrearCuentaAlVueloComponent {
  readonly i18n = inject(I18nService);
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly propuesta = input<PropuestaDeCuenta | null>(null);
  readonly dataTour = input<string | null>(null);
  readonly flotante = input(false);
  readonly tituloFlotanteId = computed(() => (this.dataTour() ?? 'cuenta-al-vuelo') + '-titulo');
  readonly creada = output<Account>();
  readonly abierto = signal(false);

  readonly etiqueta = computed(() =>
    this.i18n.t(
      this.propuesta()?.tipos.every((tipo) => tipo === 'credit')
        ? 'form.movement.account.addCard'
        : 'form.movement.account.addAccount',
    ),
  );

  alCrear(cuenta: Account): void {
    this.creada.emit(cuenta);
    this.cerrar(true);
  }

  cerrar(cuentaCreada = false): void {
    if (!this.abierto()) return;
    this.abierto.set(false);
    setTimeout(() => this.enfocarSelector(!cuentaCreada && this.flotante()));
  }

  private enfocarSelector(alBotonMas: boolean): void {
    const campo = this.anfitrion.nativeElement.parentElement;
    const control = alBotonMas
      ? this.anfitrion.nativeElement.querySelector('button')
      : campo?.querySelector('[data-slot="select-trigger"]');
    (control as HTMLElement | null)?.focus({ preventScroll: true });
  }
}
