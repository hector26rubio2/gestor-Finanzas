import { Component, computed, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { MontoInputDirective } from '@ui/monto-input';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { FieldComponent } from '@ui/field';
import { UiSelectComponent } from '@ui/select';
import type { MetaDeReparto } from '../../dominio/bolsa-mensual';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { CAPABILITIES } from '@core/state';
import { PlanningFachada } from '../../planning.fachada';

@Component({
  selector: 'fin-metas-del-plan',
  imports: [
    BarraDeAvanceComponent,
    CarruselPaginasComponent,
    PaginaDirective,
    NgTemplateOutlet,
    IconComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    MontoInputDirective,
    SheetPanelComponent,
    FieldComponent,
    UiSelectComponent,
  ],
  templateUrl: './metas-del-plan.html',
  host: { class: 'block min-w-0', 'data-slot': 'metas' },
})
export class MetasDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
  readonly variante = input<'tarjetas' | 'movil'>('tarjetas');
  readonly ultra = input(false);
  readonly carruselTableta = input(false);
  readonly tableta = input(false);
  private readonly capacidades = inject(CAPABILITIES);
  protected readonly editaEnMovil = computed(
    () =>
      this.variante() === 'movil' &&
      this.capacidades.allows('planificacion.planes.crear') &&
      this.f.visiblePlanningTabs().length > 0,
  );
  protected readonly hoja = signal(false);
  protected readonly form = signal<MetaDeReparto>({ id: '', nombre: '', destino: 'compra', objetivo: 0, aporte: 0 });
  protected readonly metasBase = computed(() =>
    this.f
      .metasDeAhorro()
      .filter(
        (meta) =>
          !this.ultra() ||
          (meta.clave === 'vacaciones' &&
            this.f.metaMonto() > 0 &&
            !this.f
              .metasReparto()
              .some((m) => m.nombre && m.destino === 'vacaciones' && m.objetivo === this.f.metaMonto())),
      ),
  );
  protected readonly metasPropias = computed(() => this.f.metasReparto().filter((m) => m.nombre));
  protected readonly paginasDeMetas = computed(() => {
    const metas = this.metasPropias();
    return Array.from({ length: Math.ceil(metas.length / 2) }, (_, pagina) =>
      metas.slice(pagina * 2, (pagina + 1) * 2),
    );
  });
  protected readonly tipos = computed(() =>
    (['compra', 'vacaciones', 'inversion'] as const).map((tipo) => ({
      value: tipo,
      label: this.i18n.t('planning.hub.pool.' + tipo),
    })),
  );
  protected readonly valida = computed(
    () =>
      !!this.form().nombre?.trim() &&
      this.form().objetivo > 0 &&
      Number.isFinite(this.form().objetivo) &&
      Number.isFinite(this.form().aporte) &&
      this.form().aporte >= 0,
  );
  protected t(clave: string): string {
    return this.i18n.t('planning.ultra.' + clave);
  }
  protected abrirMeta(meta?: MetaDeReparto): void {
    if (!this.ultra() && !this.editaEnMovil()) return;
    this.form.set(meta ? { ...meta } : { id: '', nombre: '', destino: 'compra', objetivo: 0, aporte: 0 });
    this.hoja.set(true);
  }
  protected editar<K extends keyof MetaDeReparto>(campo: K, valor: MetaDeReparto[K]): void {
    this.form.update((m) => ({ ...m, [campo]: valor }));
  }
  protected guardarMeta(): void {
    if ((!this.ultra() && !this.editaEnMovil()) || !this.valida()) return;
    const dato = this.form();
    const meta = { ...dato, nombre: dato.nombre?.trim().slice(0, 100), id: dato.id || crypto.randomUUID() };
    this.f.metasReparto.update((lista) =>
      dato.id ? lista.map((m) => (m.id === dato.id ? meta : m)) : [...lista, meta],
    );
    this.hoja.set(false);
  }
  protected quitarMeta(id: string): void {
    if (!this.ultra() && !this.editaEnMovil()) return;
    this.f.metasReparto.update((lista) => lista.filter((m) => m.id !== id));
  }
}
