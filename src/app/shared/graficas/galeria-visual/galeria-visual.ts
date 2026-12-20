import { Component, computed, inject, input, model } from '@angular/core';
import { I18nService } from '@core/i18n';
import { OpcionesDeGraficas } from '@shared/graficas/opciones-de-graficas';

@Component({
  selector: 'fin-galeria-visual',
  host: { class: 'block' },
  template: `
    <div class="flex flex-col gap-3" role="radiogroup" [attr.aria-label]="i18n.t('charts.picker.label')">
      @for (grupo of gruposVisibles(); track grupo.grupo) {
        <section class="flex flex-col gap-1.5">
          <h3 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{{ grupo.label }}</h3>
          <div
            class="grid gap-1.5"
            data-slot="galeria-visual-opciones"
            [class]="dosColumnas() ? 'grid-cols-2' : 'grid-cols-[repeat(auto-fill,minmax(150px,1fr))]'"
          >
            @for (item of grupo.tipos; track item.tipo) {
              <button
                type="button"
                role="radio"
                class="rounded-md border border-border bg-card px-2.5 py-2 text-left text-xs font-medium transition-colors hover:border-primary aria-checked:border-primary aria-checked:bg-accent aria-checked:text-primary"
                [attr.aria-checked]="valor() === item.tipo"
                (click)="valor.set(item.tipo)"
              >
                {{ item.label }}
              </button>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class GaleriaVisualComponent {
  readonly i18n = inject(I18nService);
  readonly opciones = inject(OpcionesDeGraficas);
  readonly valor = model<string>('bar');
  readonly dosColumnas = input(false);
  readonly tiposPermitidos = input<readonly string[] | null>(null);
  protected readonly gruposVisibles = computed(() => {
    const permitidos = this.tiposPermitidos();
    return this.opciones
      .grupos()
      .map((grupo) => ({
        ...grupo,
        tipos: permitidos ? grupo.tipos.filter((item) => permitidos.includes(item.tipo)) : grupo.tipos,
      }))
      .filter((grupo) => grupo.tipos.length);
  });
}
