import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent, TonoDeEstado } from '@ui/chips';
import { IconComponent, IconName } from '@ui/icon';

export interface FilaMovilAdmin {
  readonly id: string;
  readonly titulo: string;
  readonly subtitulo?: string;
  readonly identificador?: string;
  readonly avatar?: string;
  readonly icono?: IconName;
  readonly chip?: string;
  readonly tono?: TonoDeEstado;
  readonly grupo?: string;
}

interface BloqueDeFilas {
  readonly grupo: string | null;
  readonly filas: readonly FilaMovilAdmin[];
}

@Component({
  selector: 'app-admin-lista-movil',
  imports: [AvatarInicialesComponent, ChipEstadoComponent, IconComponent],
  host: { class: 'block min-w-0 min-[1280px]:hidden' },
  template: `
    @if (cargando() && !filas().length) {
      <ul
        data-slot="lista-movil-esqueleto"
        class="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-card"
        aria-busy="true"
      >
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
      <div class="flex min-w-0 flex-col gap-4">
        @for (bloque of bloques(); track $index) {
          <section class="flex min-w-0 flex-col gap-2" [attr.data-slot]="bloque.grupo ? 'grupo-de-filas' : null">
            @if (bloque.grupo) {
              <h3 class="px-1 text-xs font-semibold text-muted-foreground">{{ bloque.grupo }}</h3>
            }
            <ul
              data-slot="lista-movil"
              class="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-card"
              [attr.aria-label]="bloque.grupo ? null : etiqueta()"
            >
              @for (fila of bloque.filas; track fila.id) {
                <li>
                  <button
                    type="button"
                    class="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-start enabled:active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default"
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
                    <span class="grid min-w-0 flex-1 gap-0.5">
                      <strong class="truncate text-sm font-semibold" [attr.title]="fila.titulo">{{
                        fila.titulo
                      }}</strong>
                      @if (fila.subtitulo || fila.chip) {
                        <span class="flex min-w-0 items-center gap-2">
                          <small class="min-w-0 flex-1 truncate text-xs text-muted-foreground">{{
                            fila.subtitulo
                          }}</small>
                          @if (fila.chip) {
                            <fin-chip-estado class="shrink-0" [tono]="fila.tono ?? 'neutro'">{{
                              fila.chip
                            }}</fin-chip-estado>
                          }
                        </span>
                      }
                      @if (fila.identificador) {
                        <small
                          class="truncate font-mono text-xs text-muted-foreground"
                          [attr.title]="fila.identificador"
                          >{{ fila.identificador }}</small
                        >
                      }
                    </span>
                  </button>
                </li>
              }
            </ul>
          </section>
        }
      </div>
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
  readonly bloques = computed<readonly BloqueDeFilas[]>(() => {
    const bloques: { grupo: string | null; filas: FilaMovilAdmin[] }[] = [];
    for (const fila of this.filas()) {
      const grupo = fila.grupo ?? null;
      const ultimo = bloques[bloques.length - 1];
      if (ultimo && ultimo.grupo === grupo) ultimo.filas.push(fila);
      else bloques.push({ grupo, filas: [fila] });
    }
    return bloques;
  });
  readonly esqueleto = Array.from({ length: 5 }, (_, i) => i);
}
