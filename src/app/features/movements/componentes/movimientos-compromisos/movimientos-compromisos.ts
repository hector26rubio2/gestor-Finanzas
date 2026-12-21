import { Component, inject, signal } from '@angular/core';
import { CompromisosListaComponent } from '@shared/compromisos';
import { IconComponent } from '@ui/icon/icon';
import { MovementsFachada } from '../../movements.fachada';

@Component({
  selector: 'app-movimientos-compromisos',
  imports: [CompromisosListaComponent, IconComponent],
  host: {
    class: 'block min-w-0 min-[1280px]:[&:not([aria-busy])]:min-h-[9.5rem]',
    '[attr.aria-busy]': 'f.consultandoCompromisos()',
  },
  template: `
    @if (!f.compromisosPendientes().length && f.consultandoCompromisos()) {
      <div class="h-11 rounded-card bg-muted min-[1280px]:h-[9.5rem]" aria-busy="true"></div>
    } @else if (f.compromisosPendientes().length) {
      <section class="grid min-w-0 gap-2" data-slot="movimientos-compromisos">
        @if (f.dispositivo() === 'movil') {
          <button
            type="button"
            data-slot="compromisos-alternar"
            class="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg bg-card px-3 text-start text-sm font-semibold shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            [attr.aria-expanded]="abierto()"
            (click)="abierto.set(!abierto())"
          >
            <span>{{ f.i18n.t('compromisos.movimientos.titulo') }} ({{ f.compromisosPendientes().length }})</span>
            <fin-icon [name]="abierto() ? 'chevronUp' : 'chevronDown'" class="[--icon-size:16px]" />
          </button>
          @if (abierto()) {
            <fin-compromisos-lista
              [items]="f.compromisosPendientes()"
              [etiqueta]="f.i18n.t('compromisos.movimientos.titulo')"
              (abrir)="f.abrirCompromiso($event.compromiso)"
            />
          }
        } @else {
          <h2 class="m-0 text-sm font-semibold">
            {{ f.i18n.t('compromisos.movimientos.titulo') }} ({{ f.compromisosPendientes().length }})
          </h2>
          <fin-compromisos-lista
            variante="chips"
            [conFlechas]="f.dispositivo() === 'ultra' || f.dispositivo() === 'escritorio'"
            [ocultarFlechasSiCaben]="f.dispositivo() === 'escritorio'"
            [items]="f.compromisosPendientes()"
            [etiqueta]="f.i18n.t('compromisos.movimientos.titulo')"
            (abrir)="f.abrirCompromiso($event.compromiso)"
          />
        }
      </section>
    }
  `,
})
export class MovimientosCompromisosComponent {
  protected readonly f = inject(MovementsFachada);
  protected readonly abierto = signal(false);
}
