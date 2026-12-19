import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { ChartCardComponent, type ChartOption } from '@ui/chart';
import { cierreDelMes, contextoDelMes } from '../dominio/escala-temporal-del-plan';
import { PlanningFachada } from '../planning.fachada';

type Grafica =
  'balances' | 'payments' | 'interest' | 'timeline' | 'map' | 'cashflow' | 'monthByMonth' | 'compare' | 'investment';

@Component({
  selector: 'fin-explorador-del-plan',
  imports: [FormsModule, UiSelectComponent, HlmButton, ChartCardComponent],
  host: { class: 'block min-w-0', 'data-slot': 'graficas' },
  template: `
    <div
      class="mb-3 flex items-center justify-end gap-2"
      role="group"
      [attr.aria-label]="i18n.t('planning.hub.simulatorCharts')"
    >
      <button
        hlmBtn
        type="button"
        size="icon"
        variant="outline"
        [attr.aria-label]="i18n.t('planning.ultra.previousChart')"
        (click)="mover(-1)"
      >
        ‹
      </button>
      <fin-select
        class="min-w-0 max-w-[22rem] flex-1"
        [options]="opcionesDeGrafica()"
        [ariaLabel]="i18n.t('planning.hub.simulatorCharts')"
        [ngModel]="activa()"
        (ngModelChange)="elegir($event)"
      />
      <button
        hlmBtn
        type="button"
        size="icon"
        variant="outline"
        [attr.aria-label]="i18n.t('planning.ultra.nextChart')"
        (click)="mover(1)"
      >
        ›
      </button>
    </div>

    <fin-chart-card
      data-slot="grafica-del-escenario-activa"
      [title]="etiquetaDeGrafica(activa())"
      [description]="descripcion()"
      [grupos]="grupos()"
      [option]="grafica()"
      [hasData]="!esDeuda() || f.hayDeudas()"
      [empty]="i18n.t(f.planningTab() === 'Compra' ? 'planning.sim.empty.purchase' : 'planning.sim.debt.none')"
      [height]="300"
      [zoomObjetivo]="rangoDelMes()"
      [fechaDestacada]="fechaDestacada()"
      (pick)="eligeMes.emit($event)"
    />
  `,
})
export class ExploradorDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  readonly graficasDelObjetivo = input<readonly { id: string; etiqueta: string; grafica: ChartOption }[]>([]);
  readonly mesId = input('');
  readonly eligeMes = output<string>();
  protected readonly rangoDelMes = computed(() =>
    this.graficasDelObjetivo().length && this.mesId() ? contextoDelMes(this.mesId()) : null,
  );
  protected readonly fechaDestacada = computed(() => (this.rangoDelMes() ? cierreDelMes(this.mesId()) : null));
  protected readonly opciones = computed<readonly string[]>(() => {
    const contexto = this.graficasDelObjetivo();
    if (contexto.length) return contexto.map((g) => g.id);
    switch (this.f.planningTab()) {
      case 'Compra':
        return ['balances', 'payments', 'cashflow', 'monthByMonth', 'compare'];
      case 'Vacaciones':
        return ['cashflow', 'monthByMonth', 'compare'];
      case 'Inversión':
        return ['investment', 'monthByMonth', 'compare'];
      default:
        return ['balances', 'payments', 'interest', 'timeline', 'map', 'cashflow', 'monthByMonth', 'compare'];
    }
  });
  protected readonly activa = linkedSignal<readonly string[], string>({
    source: this.opciones,
    computation: (opciones, anterior) =>
      anterior?.value && opciones.includes(anterior.value) ? anterior.value : opciones[0],
  });
  protected etiquetaDeGrafica(id: string): string {
    return this.graficasDelObjetivo().find((g) => g.id === id)?.etiqueta ?? this.i18n.t('planning.sim.chart.' + id);
  }
  protected readonly opcionesDeGrafica = computed(() =>
    this.opciones().map((id) => ({ value: id, label: this.etiquetaDeGrafica(id) })),
  );
  protected elegir(id: string): void {
    const opcion = this.opciones().find((o) => o === id);
    if (opcion) this.activa.set(opcion);
  }
  protected mover(paso: number): void {
    const lista = this.opciones();
    this.activa.set(lista[(lista.indexOf(this.activa()) + paso + lista.length) % lista.length]);
  }
  protected readonly esDeuda = computed(() =>
    ['balances', 'payments', 'interest', 'timeline', 'map'].includes(this.activa()),
  );
  protected readonly descripcion = computed(() => {
    if (this.graficasDelObjetivo().length) return '';
    const clave = this.activa() === 'cashflow' && this.f.planningTab() === 'Vacaciones' ? 'goal' : this.activa();
    return this.i18n.t('planning.sim.chart.' + clave + 'Hint');
  });
  protected readonly grupos = computed(() =>
    this.graficasDelObjetivo().length
      ? []
      : this.activa() === 'compare'
        ? this.f.gruposDeComparacion()
        : ['interest', 'timeline', 'map'].includes(this.activa())
          ? []
          : this.f.gruposDeVista(),
  );
  protected readonly grafica = computed<ChartOption>(() => {
    const contexto = this.graficasDelObjetivo().find((g) => g.id === this.activa());
    if (contexto) return contexto.grafica;
    switch (this.activa()) {
      case 'balances':
        return this.f.graficaDeSaldos();
      case 'payments':
        return this.f.graficaDeCuotas();
      case 'interest':
        return this.f.graficaDeIntereses();
      case 'timeline':
        return this.f.graficaDeLineaDeTiempo();
      case 'map':
        return this.f.graficaDeMapa();
      case 'cashflow':
        return this.f.graficaDeFlujo();
      case 'monthByMonth':
        return this.f.graficaMesAMes();
      case 'compare':
        return this.f.graficaDeComparacion();
      case 'investment':
        return this.f.graficaDeInversion();
      default:
        return {};
    }
  });
}
