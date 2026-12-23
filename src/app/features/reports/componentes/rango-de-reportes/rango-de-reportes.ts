import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { HlmButton } from '@spartan-ng/helm/button';
import { esMesDeReporte } from '../../dominio/periodo-de-reporte';
import { I18nService } from '@core/i18n';
import { ReportsFachada } from '../../reports.fachada';

@Component({
  selector: 'fin-rango-de-reportes',
  imports: [FormsModule, UiSelectComponent, HlmButton],
  template: `
    <section class="grid min-w-0 gap-2" data-slot="periodo-movil">
      <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-2">
        <label class="grid min-w-0 gap-1 text-xs font-medium">
          {{ i18n.t('reports.overview.year') }}
          <fin-select
            [ariaLabel]="i18n.t('reports.overview.year')"
            [options]="anios()"
            [ngModel]="f.mesDeCorte().slice(0, 4)"
            (ngModelChange)="cambiarAnio($event)"
          />
        </label>
        <label class="grid min-w-0 gap-1 text-xs font-medium">
          {{ i18n.t('reports.overview.month') }}
          <fin-select
            [ariaLabel]="i18n.t('reports.overview.month')"
            [options]="meses()"
            [ngModel]="f.mesDeCorte().slice(5)"
            (ngModelChange)="cambiarMes($event)"
          />
        </label>
      </div>
      <div class="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-medium text-muted-foreground tabular-nums" data-slot="fecha-rango-movil"
          ><time [attr.datetime]="f.rangoDelReporte().start">{{ fecha(f.rangoDelReporte().start) }}</time> –
          <time [attr.datetime]="f.rangoDelReporte().end">{{ fecha(f.rangoDelReporte().end) }}</time></span
        >
        @if (f.esHistorico()) {
          <button hlmBtn type="button" variant="ghost" size="sm" class="min-h-11" (click)="f.mesPedido.set('actual')">
            {{ i18n.t('reports.overview.today') }}
          </button>
        }
      </div>
      <div
        role="group"
        data-slot="rango"
        data-tour="reportes-periodo"
        class="flex min-w-0 flex-wrap gap-1.5"
        [attr.aria-label]="i18n.t('reports.periodSelectAriaLabel')"
      >
        @for (opcion of f.reportPeriodOptions(); track opcion.value) {
          <button
            type="button"
            class="min-h-11 min-w-0 flex-1 rounded-full border px-2 text-sm font-semibold whitespace-normal max-[599.98px]:px-1 max-[599.98px]:text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            [class]="
              f.reportPeriod() === opcion.value
                ? 'border-primary bg-primary text-primary-foreground max-[599.98px]:bg-accent max-[599.98px]:text-primary'
                : 'border-border bg-card text-foreground'
            "
            [attr.aria-pressed]="f.reportPeriod() === opcion.value"
            (click)="f.reportPeriod.set(opcion.value)"
          >
            {{ opcion.label }}
          </button>
        }
      </div>
      @if (f.comparacionDisponible()) {
        <label class="grid min-w-0 gap-1 text-xs font-medium">
          {{ i18n.t('reports.comparison.title') }}
          <fin-select
            [ariaLabel]="i18n.t('reports.comparison.title')"
            [options]="modos()"
            [ngModel]="f.comparacionModo()"
            (ngModelChange)="cambiarComparacion($event)"
          />
        </label>
        @if (f.comparacionModo() !== 'ninguna') {
          @if (f.comparacionModo() === 'personalizado') {
            <label class="grid min-w-0 gap-1 text-xs font-medium"
              >{{ i18n.t('reports.compare.referenceA') }}
              <input
                class="min-h-11 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
                type="month"
                min="1900-01"
                [max]="f.hoy().slice(0, 7)"
                [value]="f.mesReferencia()"
                (change)="cambiarReferencia($event, false)"
              />
            </label>
          }
          <label class="grid min-w-0 gap-1 text-xs font-medium"
            >{{ i18n.t('reports.compare.referenceB') }}
            <input
              class="min-h-11 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
              type="month"
              min="1900-01"
              [max]="f.hoy().slice(0, 7)"
              [value]="f.mesReferenciaAdicional()"
              (change)="cambiarReferencia($event, true)"
            />
          </label>
        }
      }
      @if (f.can(f.P.reportes.exportar)) {
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11 justify-self-end"
          [disabled]="f.exportacionBloqueada()"
          (click)="f.exportReport()"
        >
          {{ i18n.t('reports.exportButton') }}
        </button>
      }
    </section>
  `,
  host: { class: 'block min-w-0' },
})
export class RangoDeReportesComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly anios = computed(() => {
    const actual = Number(this.f.hoy().slice(0, 4));
    return Array.from({ length: actual - 1899 }, (_, i) => ({ value: String(actual - i), label: String(actual - i) }));
  });
  protected readonly meses = computed(() => {
    const [anio, mes] = this.f.hoy().split('-');
    const maximo = this.f.mesDeCorte().startsWith(anio) ? Number(mes) : 12;
    const formato = new Intl.DateTimeFormat(this.f.locale(), { month: 'long', timeZone: 'UTC' });
    return Array.from({ length: maximo }, (_, i) => ({
      value: String(i + 1).padStart(2, '0'),
      label: formato.format(new Date(Date.UTC(2020, i, 1))),
    }));
  });
  protected readonly modos = computed(() => [
    { value: 'ninguna', label: this.i18n.t('reports.comparison.none') },
    { value: 'anterior', label: this.i18n.t('reports.comparison.previous') },
    { value: 'anioAnterior', label: this.i18n.t('reports.comparison.lastYear') },
    { value: 'personalizado', label: this.i18n.t('reports.compare.custom') },
  ]);
  protected fecha(valor: string): string {
    return new Intl.DateTimeFormat(this.f.locale(), { dateStyle: 'medium', timeZone: 'UTC' }).format(
      new Date(valor + 'T00:00:00Z'),
    );
  }
  protected cambiarAnio(anio: string): void {
    if (this.anios().some((o) => o.value === anio)) {
      const elegido = anio + '-' + this.f.mesDeCorte().slice(5);
      this.f.mesPedido.set(elegido >= this.f.hoy().slice(0, 7) ? 'actual' : elegido);
    }
  }
  protected cambiarMes(mes: string): void {
    if (this.meses().some((o) => o.value === mes)) {
      const elegido = this.f.mesDeCorte().slice(0, 4) + '-' + mes;
      this.f.mesPedido.set(elegido === this.f.hoy().slice(0, 7) ? 'actual' : elegido);
    }
  }
  protected cambiarComparacion(modo: string): void {
    if (modo === 'ninguna' || modo === 'anterior' || modo === 'anioAnterior' || modo === 'personalizado')
      this.f.comparacionModo.set(modo);
  }
  protected cambiarReferencia(evento: Event, adicional: boolean): void {
    const valor = (evento.target as HTMLInputElement).value;
    if (valor && (!esMesDeReporte(valor) || valor > this.f.hoy().slice(0, 7))) return;
    (adicional ? this.f.mesReferenciaAdicional : this.f.mesReferencia).set(valor);
  }
}
