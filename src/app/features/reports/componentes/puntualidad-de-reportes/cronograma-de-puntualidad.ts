import { Component, computed, inject, input } from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { I18nService } from '@core/i18n';
import type { EventoDePuntualidad } from '../../dominio/matriz-puntualidad';

@Component({
  selector: 'fin-cronograma-de-puntualidad',
  imports: [HlmTooltip],
  host: { class: 'block min-w-0' },
  template: `
    @if (filas().length) {
      <section class="rounded-card border border-border p-2" data-slot="puntualidad-cronograma">
        <h3 class="text-sm font-semibold">{{ t('timeline') }}</h3>
        <p class="mb-2 text-xs text-muted-foreground">{{ t('timelineHint') }}</p>
        <div class="max-h-72 overflow-auto" role="region" tabindex="0" [attr.aria-label]="t('timeline')">
          <div class="grid min-w-[32rem] gap-1 text-xs">
            <div class="flex justify-between text-muted-foreground">
              <span>{{ limites().desde }}</span><span>{{ limites().hasta }}</span>
            </div>
            @for (fila of filas(); track fila.id) {
              <div class="grid grid-cols-[9rem_1fr] items-center gap-3 border-b border-border p-1">
                <div class="min-w-0">
                  <strong class="block truncate" [hlmTooltip]="fila.grupo" tabindex="0">{{ fila.grupo }}</strong>
                  <span class="text-muted-foreground"
                    >{{ fila.esperado }}{{ fila.efectivo ? ' → ' + fila.efectivo : '' }}</span
                  >
                </div>
                <div
                  class="relative h-6"
                  [attr.aria-label]="
                    fila.grupo +
                    ' · ' +
                    t('expected') +
                    ': ' +
                    fila.esperado +
                    ' · ' +
                    t('effective') +
                    ': ' +
                    (fila.efectivo ?? t('sinEvidencia'))
                  "
                >
                  @if (fila.efectivo) {
                    <span
                      class="absolute top-3 h-px bg-foreground opacity-60"
                      [style.left.%]="izquierda(fila.esperado, fila.efectivo)"
                      [style.width.%]="separacion(fila.esperado, fila.efectivo)"
                    ></span>
                    <span
                      class="absolute top-2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-accent ring-1 ring-foreground"
                      [style.left.%]="posicion(fila.efectivo)"
                    ></span>
                  }
                  <span
                    class="absolute top-1.5 h-4 w-0.5 bg-foreground"
                    [style.left.%]="posicion(fila.esperado)"
                  ></span>
                </div>
              </div>
            }
          </div>
        </div>
      </section>
    }
  `,
})
export class CronogramaDePuntualidadComponent {
  private readonly i18n = inject(I18nService);
  readonly eventos = input.required<readonly EventoDePuntualidad[]>();
  protected readonly filas = computed(() =>
    this.eventos()
      .filter((e): e is EventoDePuntualidad & { esperado: string } => !!e.esperado && e.estado !== 'futuro')
      .sort((a, b) => b.esperado.localeCompare(a.esperado))
      .slice(0, 16),
  );
  protected readonly limites = computed(() => {
    const fechas = this.filas()
      .flatMap((f) => (f.efectivo ? [f.esperado, f.efectivo] : [f.esperado]))
      .sort();
    return { desde: fechas[0] ?? '', hasta: fechas.at(-1) ?? '' };
  });
  protected t(clave: string): string {
    return this.i18n.t('reports.puntualidad.' + clave);
  }
  protected posicion(fecha: string): number {
    const { desde, hasta } = this.limites();
    const inicio = Date.parse(desde);
    const fin = Date.parse(hasta);
    return inicio === fin ? 50 : 1 + ((Date.parse(fecha) - inicio) * 98) / (fin - inicio);
  }
  protected izquierda(a: string, b: string): number {
    return Math.min(this.posicion(a), this.posicion(b));
  }
  protected separacion(a: string, b: string): number {
    return Math.abs(this.posicion(a) - this.posicion(b));
  }
}
