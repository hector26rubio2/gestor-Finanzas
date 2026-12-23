import { Component, inject, model, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { presetVisible } from '../../../dominio/tema-actual';
import { PreferencesFachada } from '../../../preferences.fachada';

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
            (valueChange)="fachada.cambiarModo($event)"
          />
        </section>
        <section class="flex flex-col gap-2" data-tour="preferencias-tema">
          <h3 id="titulo-de-temas" class="text-sm font-semibold">
            {{ fachada.i18n.t('preferences.theme.presetsLabel') }}
          </h3>
          <div
            role="radiogroup"
            aria-labelledby="titulo-de-temas"
            class="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2"
            (keydown)="navegarTemas($event)"
          >
            @for (tema of fachada.temasDeRejilla(); track tema.id; let primero = $first) {
              <button
                type="button"
                role="radio"
                data-slot="muestra-de-tema"
                class="flex min-h-14 items-center gap-2.5 rounded-xl border border-border bg-card px-3 text-start text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-checked:border-primary aria-checked:bg-accent aria-checked:text-primary"
                [attr.aria-checked]="
                  !fachada.preferencias().custom && presetVisible(fachada.preferencias().theme) === tema.id
                "
                [disabled]="!fachada.puedeEditar()"
                [attr.tabindex]="tabDeTema(tema.id, primero)"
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
                @if (!fachada.preferencias().custom && presetVisible(fachada.preferencias().theme) === tema.id) {
                  <fin-icon name="check" />
                }
              </button>
            }
            @if (fachada.preferencias().customSaved; as miTema) {
              <button
                type="button"
                role="radio"
                data-slot="muestra-de-tema"
                class="flex min-h-14 items-center gap-2.5 rounded-xl border border-border bg-card px-3 text-start text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-checked:border-primary aria-checked:bg-accent aria-checked:text-primary"
                [attr.aria-checked]="fachada.preferencias().custom"
                [disabled]="!fachada.canCustomize()"
                [attr.tabindex]="fachada.preferencias().custom ? 0 : -1"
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
                @if (fachada.preferencias().custom) {
                  <fin-icon name="check" />
                }
              </button>
            }
          </div>
          @if (fachada.preferencias().customSaved) {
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
  protected readonly presetVisible = presetVisible;
  readonly abierta = model(false);
  readonly crearMiTema = output<void>();
  protected tabDeTema(id: string, primero: boolean): number {
    const p = this.fachada.preferencias();
    if (p.custom) return primero && !this.fachada.canCustomize() ? 0 : -1;
    return presetVisible(p.theme) === id ||
      (primero && !this.fachada.temasDeRejilla().some((tema) => tema.id === presetVisible(p.theme)))
      ? 0
      : -1;
  }
  protected navegarTemas(evento: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(evento.key)) return;
    const grupo = evento.currentTarget as HTMLElement;
    const opciones = [...grupo.querySelectorAll<HTMLButtonElement>('button[role=radio]:not(:disabled)')];
    const indice = opciones.indexOf(evento.target as HTMLButtonElement);
    if (indice < 0 || !opciones.length) return;
    evento.preventDefault();
    const paso = evento.key === 'ArrowLeft' || evento.key === 'ArrowUp' ? -1 : 1;
    const siguiente =
      opciones[
        evento.key === 'Home'
          ? 0
          : evento.key === 'End'
            ? opciones.length - 1
            : (indice + paso + opciones.length) % opciones.length
      ];
    siguiente.focus();
    siguiente.click();
  }
}
