import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ChipEstadoComponent } from '@ui/chips';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon/icon';
import type { CompromisoPresentado } from './presentador-de-compromisos';

let siguienteIdDeFila = 0;

@Component({
  selector: 'fin-compromisos-lista',
  imports: [HlmTooltip, ChipEstadoComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0', 'data-slot': 'compromisos' },
  template: `
    @if (variante() === 'chips') {
      <div
        class="grid min-w-0 items-center gap-2"
        [class]="flechasVisibles() ? 'grid-cols-[2.75rem_minmax(0,1fr)_2.75rem]' : 'grid-cols-[minmax(0,1fr)]'"
      >
        @if (flechasVisibles()) {
          <button
            type="button"
            data-slot="compromisos-anterior"
            class="grid size-11 cursor-pointer place-items-center rounded-lg border border-border bg-card hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-35"
            [disabled]="!puedeRetroceder()"
            [attr.aria-label]="i18n.t('carousel.previous')"
            [attr.aria-controls]="filaId"
            (click)="desplazar(-1)"
          >
            <fin-icon name="previous" aria-hidden="true" />
          </button>
        }
        <ul
          #fila
          class="flex min-w-0 gap-2 overflow-x-auto pb-1"
          data-slot="compromisos-fila"
          [class.no-scrollbar]="conFlechas()"
          [id]="filaId"
          [attr.aria-label]="etiqueta()"
          (scroll)="medir()"
          [attr.tabindex]="conFlechas() ? 0 : null"
        >
          @for (item of items(); track item.id) {
            <li class="flex-none">
              <button
                type="button"
                data-slot="compromiso"
                class="grid min-h-[5.5rem] w-72 gap-1 rounded-lg border border-border bg-card px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                (click)="abrir.emit(item)"
              >
                <span class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{{ item.fecha }}</span>
                  <fin-chip-estado [tono]="item.tono">{{ item.estado }}</fin-chip-estado>
                </span>
                <span class="truncate text-sm font-semibold" [hlmTooltip]="item.titulo">{{ item.titulo }}</span>
                <b class="text-sm tabular-nums">{{ item.monto ?? ' ' }}</b>
              </button>
            </li>
          }
        </ul>
        @if (flechasVisibles()) {
          <button
            type="button"
            data-slot="compromisos-siguiente"
            class="grid size-11 cursor-pointer place-items-center rounded-lg border border-border bg-card hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-35"
            [disabled]="!puedeAvanzar()"
            [attr.aria-label]="i18n.t('carousel.next')"
            [attr.aria-controls]="filaId"
            (click)="desplazar(1)"
          >
            <fin-icon name="next" aria-hidden="true" />
          </button>
        }
      </div>
    } @else {
      <ul class="grid gap-1" [attr.aria-label]="etiqueta()">
        @for (item of items(); track item.id) {
          <li>
            <button
              type="button"
              data-slot="compromiso"
              class="flex min-h-11 w-full items-center gap-3 rounded-lg py-1.5 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              (click)="abrir.emit(item)"
            >
              <i
                class="grid size-9 shrink-0 place-items-center rounded-full not-italic"
                [class]="item.claseDeIcono"
                aria-hidden="true"
                ><fin-icon [name]="item.icono" class="[--icon-size:18px]"
              /></i>
              <span class="grid min-w-0 flex-1">
                <span class="text-sm font-semibold break-words">{{ item.titulo }}</span>
                @if (mostrarFecha()) {
                  <small class="text-muted-foreground">{{ item.fecha }}</small>
                }
              </span>
              <span class="grid shrink-0 justify-items-end gap-1">
                @if (item.monto) {
                  <b class="text-sm tabular-nums whitespace-nowrap">{{ item.monto }}</b>
                }
                <fin-chip-estado [tono]="item.tono">{{ item.estado }}</fin-chip-estado>
              </span>
            </button>
          </li>
        }
      </ul>
    }
  `,
})
export class CompromisosListaComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly filaId = 'compromisos-fila-' + siguienteIdDeFila++;
  readonly conFlechas = input(false);
  readonly ocultarFlechasSiCaben = input(false);
  private readonly desborda = signal(false);
  protected readonly flechasVisibles = computed(
    () => this.conFlechas() && (!this.ocultarFlechasSiCaben() || this.desborda()),
  );
  private readonly fila = viewChild<ElementRef<HTMLElement>>('fila');
  protected readonly puedeRetroceder = signal(false);
  protected readonly puedeAvanzar = signal(false);

  constructor() {
    afterRenderEffect((limpiar) => {
      const activa = this.conFlechas();
      this.items();
      const fila = this.fila()?.nativeElement;
      if (!activa || !fila) return;
      this.medir();
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(() => this.medir());
      observador.observe(fila);
      if (fila.parentElement) observador.observe(fila.parentElement);
      limpiar(() => observador.disconnect());
    });
  }

  protected medir(): void {
    const fila = this.fila()?.nativeElement;
    if (!fila || !this.conFlechas()) return;
    const disponibleSinFlechas = fila.parentElement?.clientWidth ?? fila.clientWidth;
    this.desborda.set(fila.scrollWidth > disponibleSinFlechas + 1);
    this.puedeRetroceder.set(fila.scrollLeft > 1);
    this.puedeAvanzar.set(fila.scrollLeft + fila.clientWidth < fila.scrollWidth - 1);
  }

  protected desplazar(direccion: -1 | 1): void {
    const fila = this.fila()?.nativeElement;
    const tarjeta = fila?.firstElementChild;
    if (!fila || !tarjeta) return;
    const estilos = fila.ownerDocument.defaultView;
    const espacio = estilos ? parseFloat(estilos.getComputedStyle(fila).columnGap) || 0 : 0;
    const sinAnimacion = estilos?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    fila.scrollBy({
      left: direccion * (tarjeta.getBoundingClientRect().width + espacio),
      behavior: sinAnimacion ? 'instant' : 'smooth',
    });
  }

  readonly items = input.required<readonly CompromisoPresentado[]>();
  readonly variante = input<'lista' | 'chips'>('lista');
  readonly mostrarFecha = input(true);
  readonly etiqueta = input('');
  readonly abrir = output<CompromisoPresentado>();
}
