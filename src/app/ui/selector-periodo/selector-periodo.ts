import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { I18nService } from '@core/i18n';
import { PREFERENCES } from '@core/utils/preferencias';
import { addMonthsToIso, todayIso } from '@core/utils/dates';
import { DateFieldComponent } from '@ui/date-field/date-field';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon/icon';
import { Pantalla } from '@ui/pantalla';
import { SegmentedComponent, SegmentedOption } from '@ui/segmented/segmented';
import { SelectorPeriodoRangoComponent } from './selector-periodo-rango';
import {
  Granularidad,
  GranularidadSimple,
  SeleccionDePeriodo,
  desplazarSeleccion,
  seleccionDeAncla,
  textoDelPeriodo,
} from './periodo';

const GRANULARIDADES: readonly Granularidad[] = ['dia', 'semana', 'mes', 'anio', 'rango'];

const CLAVE_DE_GRANULARIDAD: Record<Granularidad, string> = {
  dia: 'day',
  semana: 'week',
  mes: 'month',
  anio: 'year',
  rango: 'range',
};

const BOTON_DE_PASO =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

@Component({
  selector: 'fin-selector-periodo',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    HlmButton,
    HlmPopoverImports,
    DateFieldComponent,
    HojaComponent,
    IconComponent,
    SegmentedComponent,
    SelectorPeriodoRangoComponent,
  ],
  host: { class: 'inline-flex max-w-full min-w-0 items-center gap-1.5', 'data-slot': 'selector-periodo' },
  templateUrl: './selector-periodo.html',
})
export class SelectorPeriodoComponent {
  protected readonly i18n = inject(I18nService);
  private readonly preferencias = inject(PREFERENCES);
  protected readonly dispositivo = inject(Pantalla).dispositivo;

  readonly seleccion = model.required<SeleccionDePeriodo>();
  readonly conFlechas = input(false);
  readonly sinPeriodo = input(false);
  readonly conIcono = input(false);
  readonly etiquetasCompletas = input(false);

  protected readonly abierto = signal(false);
  protected readonly botonDePaso = BOTON_DE_PASO;
  private readonly claseBaseDelChip =
    'inline-flex h-11 min-w-0 items-center justify-center gap-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
  protected readonly claseDelChip = computed(() =>
    this.dispositivo() === 'movil'
      ? `${this.claseBaseDelChip} rounded-full border border-primary bg-accent px-3.5 text-primary`
      : `${this.claseBaseDelChip} rounded-lg border border-border bg-card px-4 text-foreground hover:bg-accent data-[state=open]:border-primary data-[state=open]:text-primary`,
  );

  private readonly locale = computed(() => this.preferencias().locale);

  protected readonly texto = computed(() =>
    this.sinPeriodo()
      ? this.i18n.t(this.conIcono() ? 'periodSelector.allTime' : 'periodSelector.all')
      : this.textoDe(this.seleccion()),
  );

  protected readonly etiquetaDelChip = computed(() => `${this.i18n.t('periodSelector.open')}: ${this.texto()}`);

  protected readonly opciones = computed<SegmentedOption[]>(() =>
    GRANULARIDADES.map((valor) => ({
      value: valor,
      label: this.i18n.t(`periodSelector.${CLAVE_DE_GRANULARIDAD[valor]}`),
    })),
  );

  protected readonly cierraAlElegir = computed(() => {
    if (this.dispositivo() !== 'movil') return false;
    const { granularidad } = this.seleccion();
    return granularidad === 'mes' || granularidad === 'dia';
  });

  protected readonly conBotonListo = computed(() => !this.cierraAlElegir());

  protected readonly anioActual = computed(() => this.seleccion().desde.slice(0, 4));

  protected readonly mesActual = computed(() => Number(this.seleccion().desde.slice(5, 7)));

  protected readonly meses = computed(() => {
    const formato = new Intl.DateTimeFormat(this.locale(), { month: 'short', timeZone: 'UTC' });
    return Array.from({ length: 12 }, (_, indice) => ({
      numero: indice + 1,
      nombre: formato.format(new Date(Date.UTC(2026, indice, 1))),
    }));
  });

  protected readonly resumenDeSemana = computed(() =>
    textoDelPeriodo({ ...this.seleccion(), granularidad: 'rango' }, this.locale(), () => ''),
  );

  private textoDe(seleccion: SeleccionDePeriodo): string {
    return textoDelPeriodo(seleccion, this.locale(), (numero) =>
      this.i18n.t('periodSelector.weekLabel', { n: numero }),
    );
  }

  protected mover(pasos: number): void {
    this.seleccion.set(desplazarSeleccion(this.seleccion(), pasos));
  }

  protected moverAnio(pasos: number): void {
    const actual = this.seleccion();
    this.seleccion.set(
      actual.granularidad === 'anio'
        ? desplazarSeleccion(actual, pasos)
        : seleccionDeAncla(addMonthsToIso(actual.desde, pasos * 12), 'mes'),
    );
  }

  protected elegirMes(numero: number): void {
    const mes = String(numero).padStart(2, '0');
    this.seleccion.set(seleccionDeAncla(`${this.anioActual()}-${mes}-01`, 'mes'));
    this.cerrarSiAplica();
  }

  protected elegirFecha(fecha: string): void {
    if (!fecha) return;
    this.seleccion.set(seleccionDeAncla(fecha, this.seleccion().granularidad as GranularidadSimple));
    this.cerrarSiAplica();
  }

  private cerrarSiAplica(): void {
    if (this.cierraAlElegir()) this.abierto.set(false);
  }

  protected elegirDesde(fecha: string): void {
    if (!fecha) return;
    const actual = this.seleccion();
    this.seleccion.set({ granularidad: 'rango', desde: fecha, hasta: fecha > actual.hasta ? fecha : actual.hasta });
  }

  protected elegirHasta(fecha: string): void {
    if (!fecha) return;
    const actual = this.seleccion();
    this.seleccion.set({ granularidad: 'rango', desde: fecha < actual.desde ? fecha : actual.desde, hasta: fecha });
  }

  protected cambiarGranularidad(valor: string): void {
    const granularidad = valor as Granularidad;
    const actual = this.seleccion();
    if (granularidad === actual.granularidad) return;
    const hoy = todayIso();
    const ancla = actual.desde <= hoy && hoy <= actual.hasta ? hoy : actual.desde;
    this.seleccion.set(
      granularidad === 'rango'
        ? { granularidad, desde: actual.desde, hasta: actual.hasta }
        : seleccionDeAncla(ancla, granularidad),
    );
  }
}
