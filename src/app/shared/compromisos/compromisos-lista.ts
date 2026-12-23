import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import type { CompromisoPresentado } from './presentador-de-compromisos';
@Component({
  selector: 'fin-compromisos-lista',
  imports: [
    HlmTooltip,
    CarruselPaginasComponent,
    ChipEstadoComponent,
    IconComponent,
    NgTemplateOutlet,
    PaginaDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0', 'data-slot': 'compromisos' },
  template: `
    @if (variante() === 'chips') {
      @if (conCarrusel()) {
        <fin-carrusel-paginas
          data-slot="compromisos-carrusel"
          [ariaLabel]="etiqueta()"
          [porVista]="tarjetasPorVista()"
          [ventanaCompleta]="true"
        >
          @for (item of items(); track item.id) {
            <div finPagina>
              <ng-container [ngTemplateOutlet]="tarjeta" [ngTemplateOutletContext]="{ $implicit: item }" />
            </div>
          }
        </fin-carrusel-paginas>
      } @else {
        <ul class="flex min-w-0 gap-2 overflow-x-auto pb-1" data-slot="compromisos-fila" [attr.aria-label]="etiqueta()">
          @for (item of items(); track item.id) {
            <li class="w-72 flex-none">
              <ng-container [ngTemplateOutlet]="tarjeta" [ngTemplateOutletContext]="{ $implicit: item }" />
            </li>
          }
        </ul>
      }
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
    <ng-template #tarjeta let-item>
      <button
        type="button"
        data-slot="compromiso"
        class="grid min-h-[5.5rem] w-full min-w-0 gap-1 rounded-lg border border-border bg-card px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        (click)="abrir.emit(item)"
      >
        <span class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{{ item.fecha }}</span>
          <fin-chip-estado [tono]="item.tono">{{ item.estado }}</fin-chip-estado>
        </span>
        <span class="truncate text-sm font-semibold" [hlmTooltip]="item.titulo">{{ item.titulo }}</span>
        <b class="text-sm tabular-nums">{{ item.monto ?? ' ' }}</b>
      </button>
    </ng-template>
  `,
})
export class CompromisosListaComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  readonly conCarrusel = input(false);
  protected readonly tarjetasPorVista = signal(1);

  constructor() {
    afterNextRender(() => {
      const medir = (ancho: number) => this.tarjetasPorVista.set(Math.max(1, Math.floor((ancho + 12) / 300)));
      medir(this.host.clientWidth);
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(([entrada]) => medir(entrada.contentRect.width));
      observador.observe(this.host);
      this.destroyRef.onDestroy(() => observador.disconnect());
    });
  }
  readonly items = input.required<readonly CompromisoPresentado[]>();
  readonly variante = input<'lista' | 'chips'>('lista');
  readonly mostrarFecha = input(true);
  readonly etiqueta = input('');
  readonly abrir = output<CompromisoPresentado>();
}
