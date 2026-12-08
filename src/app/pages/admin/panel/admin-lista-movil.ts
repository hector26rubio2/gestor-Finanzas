import { Component, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent, TonoDeEstado } from '@ui/chips';
import { IconComponent, IconName } from '@ui/icon';

export interface FilaMovilAdmin {
  readonly id: string;
  readonly titulo: string;
  readonly subtitulo?: string;
  readonly avatar?: string;
  readonly icono?: IconName;
  readonly subtituloCompleto?: boolean;
  readonly chip?: string;
  readonly tono?: TonoDeEstado;
}

@Component({
  selector: 'app-admin-lista-movil',
  imports: [AvatarInicialesComponent, ChipEstadoComponent, IconComponent],
  host: { class: 'block min-w-0 min-[600px]:hidden' },
  template: `
    @if (cargando() && !filas().length) {
      <ul data-slot="lista-movil-esqueleto" class="divide-y divide-border" aria-busy="true">
        @for (n of esqueleto; track n) {
          <li class="flex min-h-14 items-center gap-3 px-4 py-2.5">
            <span class="size-10 shrink-0 animate-pulse rounded-full bg-muted"></span>
            <span class="grid min-w-0 flex-1 gap-1.5">
              <span class="h-3.5 w-2/3 animate-pulse rounded-md bg-muted"></span>
              <span class="h-3 w-1/2 animate-pulse rounded-md bg-muted"></span>
            </span>
          </li>
        }
      </ul>
    } @else if (!filas().length) {
      <p class="px-4 py-8 text-center text-sm text-muted-foreground">{{ i18n.t('table.empty') }}</p>
    } @else {
      <ul data-slot="lista-movil" class="divide-y divide-border" [attr.aria-label]="etiqueta()">
        @for (fila of filas(); track fila.id) {
          <li>
            <button
              type="button"
              class="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-start enabled:active:bg-accent disabled:cursor-default"
              [disabled]="!interactiva()"
              (click)="elegida.emit(fila.id)"
            >
              @if (fila.avatar) {
                <fin-avatar [nombre]="fila.avatar" />
              } @else {
                <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                  <fin-icon [name]="fila.icono ?? 'list'" />
                </span>
              }
              <span class="grid min-w-0 flex-1">
                <strong class="line-clamp-2 text-sm font-semibold [overflow-wrap:anywhere]">{{ fila.titulo }}</strong>
                @if (fila.subtitulo) {
                  <small
                    class="text-xs text-muted-foreground [overflow-wrap:anywhere]"
                    [class.line-clamp-1]="!fila.subtituloCompleto"
                    >{{ fila.subtitulo }}</small
                  >
                }
              </span>
              @if (fila.chip) {
                <fin-chip-estado [tono]="fila.tono ?? 'neutro'">{{ fila.chip }}</fin-chip-estado>
              }
              @if (interactiva()) {
                <fin-icon name="next" class="shrink-0 text-muted-foreground" />
              }
            </button>
          </li>
        }
      </ul>
    }
  `,
})
export class AdminListaMovilComponent {
  readonly i18n = inject(I18nService);
  readonly filas = input.required<readonly FilaMovilAdmin[]>();
  readonly cargando = input(false);
  readonly interactiva = input(true);
  readonly etiqueta = input('');
  readonly elegida = output<string>();
  readonly esqueleto = Array.from({ length: 5 }, (_, i) => i);
}
