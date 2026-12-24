import { Component, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartCardComponent, ChartThemeService, anillo } from '@ui/chart';
import { ChipEstadoComponent } from '@ui/chips';
import { AccountsFachada } from '../../accounts.fachada';

@Component({
  selector: 'app-contexto-de-cuentas',
  imports: [ChartCardComponent, ChipEstadoComponent, HlmButton],
  host: { class: 'grid min-w-0 content-start gap-4', 'data-slot': 'contexto-de-cuentas' },
  template: `
    @if (fachada.nextDue(); as proxima) {
      <section class="grid gap-3 rounded-card bg-card p-4 shadow-card" data-slot="proximo-pago">
        <header class="flex items-center justify-between gap-2">
          <h2 class="text-base font-bold">{{ i18n.t('accounts.nextPayment.title') }}</h2>
          <fin-chip-estado tono="aviso">{{
            i18n.t('accounts.nextPayment.inDays', { n: proxima.days })
          }}</fin-chip-estado>
        </header>
        <dl class="grid grid-cols-2 gap-3">
          <div>
            <dt class="text-xs text-muted-foreground">{{ proxima.account.name }}</dt>
            <dd class="text-lg font-bold tabular-nums">
              {{ fachada.dinero(fachada.deudaDe(proxima.account), proxima.account.currency) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">{{ i18n.t('accounts.statementTrace.dueDate') }}</dt>
            <dd class="text-lg font-bold">{{ fachada.fechaLarga(proxima.date) }}</dd>
          </div>
        </dl>
        @if (fachada.puedePagar()) {
          <button
            hlmBtn
            type="button"
            class="min-h-11 rounded-xl font-semibold"
            (click)="fachada.registrarAbono(proxima.account.id)"
          >
            {{ i18n.t('accounts.selected.payment') }}
          </button>
        }
      </section>
    }
    <fin-chart-card
      data-slot="distribucion-del-disponible"
      [title]="i18n.t('accounts.distribution.title')"
      [option]="distribucion()"
      [hasData]="porciones().length > 0"
      [empty]="i18n.t('accounts.chart.empty')"
      [height]="200"
    />
  `,
})
export class ContextoDeCuentasComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = this.fachada.i18n;
  private readonly tema = inject(ChartThemeService);
  protected readonly porciones = computed(() =>
    this.fachada
      .cuentasDeSaldo()
      .map((cuenta) => ({ nombre: cuenta.name, valor: this.fachada.saldoDe(cuenta) }))
      .filter((porcion) => porcion.valor > 0),
  );
  protected readonly distribucion = computed(() =>
    anillo(this.tema.palette(), this.porciones(), (valor) => this.fachada.dinero(valor), {
      valor: String(this.porciones().length),
      etiqueta: this.i18n.t('accounts.section.accounts'),
    }),
  );
}
