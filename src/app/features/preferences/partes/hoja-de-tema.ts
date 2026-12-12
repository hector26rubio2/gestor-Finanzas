import { Component, inject, model, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PreferencesFachada } from '../preferences-fachada';

@Component({
  selector: 'app-hoja-de-tema',
  imports: [HlmButton, HojaComponent, IconComponent, SegmentedComponent],
  host: { class: 'contents' },
  template: `
    <fin-hoja
      [abierta]="abierta()"
      (abiertaChange)="abierta.set($event)"
      [titulo]="fachada.i18n.t('preferences.quick.theme')"
    >
      <div class="flex flex-col gap-5" data-slot="hoja-de-tema">
        <section class="flex flex-col gap-2">
          <h3 class="text-sm font-semibold">{{ fachada.i18n.t('preferences.theme.modeLabel') }}</h3>
          <fin-segmented
            data-tour="preferencias-modo"
            [anchoCompleto]="true"
            [value]="fachada.temaActual().modo"
            [options]="fachada.modoOptions()"
            [ariaLabel]="fachada.i18n.t('preferences.quick.theme')"
            (valueChange)="elegirModo($event)"
          />
        </section>
        <section class="flex flex-col gap-2" data-tour="preferencias-tema">
          <h3 id="titulo-de-temas" class="text-sm font-semibold">
            {{ fachada.i18n.t('preferences.theme.presetsLabel') }}
          </h3>
          <div role="radiogroup" aria-labelledby="titulo-de-temas" class="grid grid-cols-2 gap-2">
            @for (tema of fachada.temasDeRejilla(); track tema.id) {
              <button
                type="button"
                role="radio"
                data-slot="muestra-de-tema"
                class="flex min-h-14 items-center gap-2.5 rounded-xl border border-border bg-card px-3 text-start text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-checked:border-primary aria-checked:bg-accent aria-checked:text-primary"
                [attr.aria-checked]="
                  !fachada.store.preferences().custom && fachada.store.preferences().theme === tema.id
                "
                [disabled]="!puedeEditar()"
                (click)="fachada.setTheme(tema.id)"
              >
                <span class="relative size-8 shrink-0" aria-hidden="true">
                  <span
                    class="absolute start-0 top-0 size-6 rounded-full border border-border"
                    [style.background]="tema.fondo"
                  ></span>
                  <span
                    class="absolute end-0 bottom-0 size-5 rounded-full border border-card"
                    [style.background]="tema.acento"
                  ></span>
                </span>
                <span class="min-w-0 flex-1 leading-tight">{{ tema.label }}</span>
                @if (!fachada.store.preferences().custom && fachada.store.preferences().theme === tema.id) {
                  <fin-icon name="check" />
                }
              </button>
            }
            @if (fachada.store.preferences().customSaved; as miTema) {
              <button
                type="button"
                role="radio"
                data-slot="muestra-de-tema"
                class="flex min-h-14 items-center gap-2.5 rounded-xl border border-border bg-card px-3 text-start text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-checked:border-primary aria-checked:bg-accent aria-checked:text-primary"
                [attr.aria-checked]="fachada.store.preferences().custom"
                [disabled]="!fachada.canCustomize()"
                (click)="fachada.usarMiTema()"
              >
                <span class="relative size-8 shrink-0" aria-hidden="true">
                  <span
                    class="absolute start-0 top-0 size-6 rounded-full border border-border"
                    [style.background]="miTema.background"
                  ></span>
                  <span
                    class="absolute end-0 bottom-0 size-5 rounded-full border border-card"
                    [style.background]="miTema.primary"
                  ></span>
                </span>
                <span class="min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]">{{ miTema.name }}</span>
                @if (fachada.store.preferences().custom) {
                  <fin-icon name="check" />
                }
              </button>
            }
          </div>
          @if (fachada.store.preferences().customSaved) {
            <button
              hlmBtn
              variant="ghost"
              type="button"
              class="min-h-11 self-start"
              data-testid="borrar-mi-tema"
              [disabled]="!fachada.canCustomize()"
              (click)="fachada.borrarMiTema()"
            >
              {{ fachada.i18n.t('preferences.themeDelete') }}
            </button>
          }
        </section>
        @if (fachada.canCustomize()) {
          <button hlmBtn variant="outline" type="button" class="min-h-11 w-full" (click)="crearMiTema.emit()">
            <fin-icon name="paintbrush" /> {{ fachada.i18n.t('preferences.theme.create') }}
          </button>
        }
      </div>
    </fin-hoja>
  `,
})
export class HojaDeTemaComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly abierta = model(false);
  readonly crearMiTema = output<void>();

  protected puedeEditar(): boolean {
    return this.fachada.can(this.fachada.P.preferencias.editar);
  }

  protected elegirModo(valor: string): void {
    if (!this.puedeEditar()) return;
    if (valor === 'light' || valor === 'dark' || valor === 'system') this.fachada.setTheme(valor);
  }
}
