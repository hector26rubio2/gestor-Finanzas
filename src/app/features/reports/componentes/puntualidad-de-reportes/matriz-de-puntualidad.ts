import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { AppStore } from '@core/state';
import { I18nService } from '@core/i18n';
import { HlmButton } from '@spartan-ng/helm/button';
import { GraficaDePuntualidadComponent } from './grafica-de-puntualidad';
import {
  agruparPuntualidad,
  BANDAS_DE_PUNTUALIDAD,
  type BandaDePuntualidad,
  type EventoDePuntualidad,
} from '../../dominio/matriz-puntualidad';

@Component({
  selector: 'fin-matriz-de-puntualidad',
  imports: [HlmButton, GraficaDePuntualidadComponent],
  host: { class: 'block min-w-0' },
  template: `
    @if (grupos().length) {
      <fin-grafica-de-puntualidad [eventos]="eventos()" [claveDeImporte]="claveDeImporte()" />
      <div class="max-h-80 overflow-auto overscroll-contain" role="region" tabindex="0" [attr.aria-label]="t('table')">
        <table class="w-full min-w-[46rem] border-collapse text-sm" data-slot="puntualidad-matriz">
          <thead class="sticky top-0 z-10 bg-card">
            <tr class="border-b border-border">
              <th scope="col" class="p-2 text-start">{{ t('subject') }}</th>
              @for (banda of bandas; track banda) {
                <th scope="col" class="p-2 text-center whitespace-nowrap">{{ t(banda) }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (grupo of grupos(); track grupo.id) {
              <tr class="border-b border-border">
                <th scope="row" class="p-2 text-start font-medium">{{ grupo.nombre }}</th>
                @for (banda of bandas; track banda) {
                  @let cantidad = grupo.bandas[banda].length;
                  <td class="p-1 text-center">
                    @if (cantidad) {
                      <button
                        hlmBtn
                        type="button"
                        size="sm"
                        variant="ghost"
                        class="min-w-12 border border-border tabular-nums"
                        [class.bg-muted]="banda === 'sinEvidencia' || banda === 'pendiente'"
                        [class.bg-accent/15]="banda === 'hasta7' || banda === 'hasta30' || banda === 'masDe30'"
                        [attr.aria-label]="grupo.nombre + ' · ' + t(banda) + ' · ' + cantidad"
                        [attr.aria-pressed]="seleccion()?.id === grupo.id && seleccion()?.banda === banda"
                        (click)="seleccion.set({ id: grupo.id, banda })"
                      >
                        {{ cantidad }}
                      </button>
                    } @else {
                      <span class="text-muted-foreground">—</span>
                    }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (detalle().length) {
        <div
          role="region"
          tabindex="0"
          [attr.aria-label]="t('detail')"
          class="mt-2 max-h-56 overflow-auto overscroll-contain"
        >
          <table class="w-full min-w-[39rem] border-collapse text-sm" data-slot="puntualidad-detalle">
            <caption class="p-2 text-start font-semibold">
              {{
                t('detail')
              }}
            </caption>
            <thead class="sticky top-0 bg-card">
              <tr class="border-b border-border">
                <th scope="col" class="p-2 text-start">{{ t('expected') }}</th>
                <th scope="col" class="p-2 text-start">{{ t('effective') }}</th>
                <th scope="col" class="p-2 text-start">{{ t('recorded') }}</th>
                <th scope="col" class="p-2 text-end">{{ t('delay') }}</th>
                <th scope="col" class="p-2 text-end">{{ t(claveDeImporte()) }}</th>
              </tr>
            </thead>
            <tbody>
              @for (evento of detalle(); track evento.id) {
                <tr class="border-b border-border tabular-nums">
                  <td class="p-2 whitespace-nowrap">{{ evento.esperado ?? '—' }}</td>
                  <td class="p-2 whitespace-nowrap">{{ evento.efectivo ?? '—' }}</td>
                  <td class="p-2 whitespace-nowrap">{{ evento.registrado ?? '—' }}</td>
                  <td class="p-2 text-end">{{ evento.dias ?? '—' }}</td>
                  <td class="p-2 text-end whitespace-nowrap">
                    {{ evento.moneda && evento.pendiente != null ? monetario(evento.pendiente, evento.moneda) : '—' }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    } @else {
      <p class="text-sm text-muted-foreground" role="status">{{ t('empty') }}</p>
    }
  `,
})
export class MatrizDePuntualidadComponent {
  readonly eventos = input.required<readonly EventoDePuntualidad[]>();
  readonly claveDeImporte = input('amount');
  private readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  protected readonly bandas = BANDAS_DE_PUNTUALIDAD;
  protected readonly grupos = computed(() => agruparPuntualidad(this.eventos()));
  protected readonly seleccion = linkedSignal({
    source: this.eventos,
    computation: (): { id: string; banda: BandaDePuntualidad } | null => null,
  });
  protected readonly detalle = computed(() => {
    const seleccion = this.seleccion();
    return seleccion ? (this.grupos().find((g) => g.id === seleccion.id)?.bandas[seleccion.banda] ?? []) : [];
  });
  protected t(clave: string): string {
    return this.i18n.t('reports.puntualidad.' + clave);
  }
  protected monetario(monto: number, moneda: string): string {
    try {
      return new Intl.NumberFormat(this.store.preferences().locale, { style: 'currency', currency: moneda }).format(
        monto,
      );
    } catch {
      return moneda + ' ' + monto;
    }
  }
}
