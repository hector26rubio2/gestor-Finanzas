import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore, type Movement } from '@core/state';
import { agruparPorDia } from '@ui/fila-movimiento';
import { FilaClasificadaComponent } from './fila-clasificada';
import { presentarFilaDeMovimiento, signoVisibleDeMovimiento } from './movimiento-presentacion';

export const MOVIMIENTOS_COMPACTOS = 5;

@Component({
  selector: 'fin-movimientos-compactos',
  imports: [FilaClasificadaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-slot': 'movimientos-compactos', class: 'block min-w-0' },
  template: `
    @if (!grupos().length) {
      <p class="py-4 text-center text-sm text-muted-foreground" role="status">
        {{ i18n.t(cargando() ? 'workspace.recent.loading' : 'workspace.recent.empty') }}
      </p>
    }
    @for (grupo of grupos(); track grupo.fecha) {
      <div data-slot="grupo-de-dia">
        @if (!sinEncabezados()) {
          @if (nivelDia() === 3) {
            <h3 class="mt-2 mb-1 text-xs font-semibold text-muted-foreground">{{ grupo.etiqueta }}</h3>
          } @else {
            <h4 class="mt-2 mb-1 text-xs font-semibold text-muted-foreground">{{ grupo.etiqueta }}</h4>
          }
        }
        <ul class="divide-y divide-border">
          @for (fila of grupo.items; track fila.id) {
            <li>
              <button
                type="button"
                data-slot="fila-de-movimiento"
                class="block min-h-14 w-full rounded-lg text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                (click)="abrir.emit(fila.id)"
              >
                <fin-fila-clasificada
                  class="w-full"
                  [compacta]="true"
                  [clase]="fila.clase"
                  [descripcion]="fila.descripcion"
                  [subtitulo]="fila.subtitulo"
                  [importe]="fila.importe"
                  [tipo]="fila.tipo"
                  [signoExplicito]="fila.signo"
                  [icono]="fila.categoriaConocida ? fila.icono : null"
                  [color]="fila.color"
                />
              </button>
            </li>
          }
        </ul>
      </div>
    }
  `,
})
export class MovimientosCompactosComponent {
  private readonly store = inject(AppStore);
  protected readonly i18n = inject(I18nService);
  readonly movimientos = input.required<readonly Movement[]>();
  readonly maximo = input(MOVIMIENTOS_COMPACTOS);
  readonly cargando = input(false);
  readonly sinEncabezados = input(false);
  readonly nivelDia = input<3 | 4>(4);
  readonly mostrarHora = input(false);
  readonly abrir = output<string>();

  private readonly filas = computed(() => {
    const categorias = new Map(this.store.categories().map((categoria) => [categoria.name, categoria]));
    return this.movimientos()
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, this.maximo())
      .map((movimiento) => ({
        ...presentarFilaDeMovimiento(movimiento, {
          categoria: categorias.get(movimiento.category),
          cuenta: [
            movimiento.accountName ?? this.store.account(movimiento.accountId)?.name,
            this.mostrarHora() ? movimiento.hora : null,
          ]
            .filter(Boolean)
            .join(' · '),
          formatearImporte: (valor) => this.store.money(valor),
        }),
        signo: signoVisibleDeMovimiento(movimiento),
      }));
  });
  protected readonly grupos = computed(() =>
    agruparPorDia(this.filas(), this.store.hoy(), this.store.preferences().locale, {
      hoy: this.i18n.t('day.today'),
      ayer: this.i18n.t('day.yesterday'),
    }),
  );
}
