import { Component, inject, signal } from '@angular/core';
import type { Investment } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { IconComponent } from '@ui/icon';
import { CIFRA_OCULTA, TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { CarteraDistribucionMovilComponent } from '../partes/distribucion-movil';
import { CarteraCostoValorMovilComponent } from '../partes/bloques-de-costo-valor-movil';
import { CarteraListaMovilComponent } from '../partes/lista-de-inversiones-movil';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'app-portfolio-movil',
  imports: [
    IconComponent,
    TarjetaDestacadaComponent,
    CarteraCostoValorMovilComponent,
    CarteraDistribucionMovilComponent,
    CarteraListaMovilComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-tarjeta-destacada
        class="flex flex-col justify-center"
        data-slot="patrimonio-neto"
        data-tour="inversiones-kpis"
        [etiqueta]="fachada.i18n.t('portfolio.overview.netWorth')"
        [cifra]="fachada.store.money(fachada.patrimonioNeto())"
        [(oculto)]="cifrasOcultas"
      >
        <dl class="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs [&>div]:min-w-0" data-slot="cifras-del-patrimonio">
          <div data-slot="kpi-patrimonio-liquido">
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.available.label') }}</dt>
            <dd class="truncate text-sm font-bold tabular-nums">
              {{ visible(fachada.store.money(fachada.store.available() - fachada.store.debt())) }}
            </dd>
          </div>
          <div>
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.investments.label') }}</dt>
            <dd class="truncate text-sm font-bold tabular-nums">
              {{ visible(fachada.store.money(fachada.investmentValue())) }}
            </dd>
          </div>
          <div class="col-span-2">
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.gain.label') }}</dt>
            <dd class="inline-flex max-w-full items-center gap-0.5 truncate text-sm font-bold tabular-nums">
              <fin-icon [name]="fachada.gainIcon()" class="shrink-0 [--icon-size:14px]" />
              {{ visible(fachada.store.money(fachada.investmentGain())) }}
            </dd>
          </div>
        </dl>
        @if (fachada.otrasMonedasTexto(); as otras) {
          @if (!cifrasOcultas()) {
            <p class="mt-2 truncate text-xs text-white/75" data-slot="otras-monedas">{{ otras }}</p>
          }
        }
      </fin-tarjeta-destacada>
      <fin-cartera-distribucion-movil />
      <fin-cartera-lista-movil [seleccionadaId]="fachada.inversionElegidaId()" (elegir)="abrir($event)" />
      <fin-cartera-costo-valor-movil />
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'patrimonio-movil' },
})
export class PortfolioMovilComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly cifrasOcultas = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.fachada.puedeCrear()
        ? {
            icono: 'plus',
            etiqueta: this.fachada.i18n.t('workspace.actions.newInvestment'),
            ejecutar: () => this.fachada.store.form.set({ kind: 'investment' }),
          }
        : null,
    );
  }

  protected visible(cifra: string): string {
    return this.cifrasOcultas() ? CIFRA_OCULTA : cifra;
  }

  protected abrir(inversion: Investment): void {
    this.fachada.elegir(inversion.id);
    this.fachada.editar(inversion.id);
  }
}
