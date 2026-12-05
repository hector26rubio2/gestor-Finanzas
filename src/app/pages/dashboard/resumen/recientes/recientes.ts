import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { AppStore, CAPABILITIES, esGasto, esIngreso } from '@core/state';
import { periodoDeLaEscala } from '@features/movements/filtros-por-url';
import { CategoryIconComponent } from '@ui/category-icon';
import { ChipEstadoComponent } from '@ui/chips';
import { FilaMovimientoComponent, TipoDeImporte, agruparPorDia } from '@ui/fila-movimiento';
import { IconComponent } from '@ui/icon';
import { Pantalla, esEscritorio } from '@ui/pantalla';
import { DatosDelTablero } from '../../dashboard-datos';
import { DashboardPeriodo } from '../../periodo/dashboard-periodo';

const FILAS_EN_MOVIL = 5;
const FILAS_EN_TABLETA = 8;
const FILAS_EN_ESCRITORIO = 6;

export interface FilaReciente {
  id: string;
  date: string;
  description: string;
  category: string;
  account: string;
  icon: string;
  color: string | null;
  tipo: TipoDeImporte;
  importe: string;
  confirmado: boolean;
}

export function tipoDeImporte(movimiento: Parameters<typeof esGasto>[0]): TipoDeImporte {
  if (esGasto(movimiento)) return 'gasto';
  if (esIngreso(movimiento)) return 'ingreso';
  return 'neutro';
}

@Component({
  selector: 'fin-resumen-recientes',
  imports: [
    CategoryIconComponent,
    ChipEstadoComponent,
    FilaMovimientoComponent,
    HlmButton,
    HlmCard,
    IconComponent,
    RouterLink,
  ],
  templateUrl: './recientes.html',
  host: { class: 'block min-w-0', 'data-slot': 'recientes' },
})
export class ResumenRecientesComponent {
  readonly datos = input.required<DatosDelTablero>();
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  private readonly caps = inject(CAPABILITIES);
  private readonly pantalla = inject(Pantalla);
  private readonly periodo = inject(DashboardPeriodo);

  readonly visible = computed(() => this.caps.allows(P.dashboard.tabla.ver));
  readonly puedeVerMovimientos = computed(() => this.caps.allows(P.movimientos.ver));
  readonly puedeAbrirDetalle = computed(() => this.caps.allows(P.dashboard.detalle.ver));
  readonly escritorio = computed(() => esEscritorio(this.pantalla.tamano()));
  readonly titulo = computed(() => this.i18n.t(this.escritorio() ? 'home.latest.title' : 'home.recent.title'));
  private readonly cantidad = computed(() => {
    const tamano = this.pantalla.tamano();
    if (tamano === 'compacto') return FILAS_EN_MOVIL;
    return esEscritorio(tamano) ? FILAS_EN_ESCRITORIO : FILAS_EN_TABLETA;
  });

  readonly filas = computed<FilaReciente[]>(() => {
    const categorias = new Map(this.store.categories().map((categoria) => [categoria.name, categoria]));
    return this.datos()
      .movements()
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, this.cantidad())
      .map((movimiento) => {
        const categoria = categorias.get(movimiento.category);
        return {
          id: movimiento.id,
          date: movimiento.date,
          description: movimiento.description,
          category: movimiento.category,
          account: this.store.account(movimiento.accountId)?.name ?? '',
          icon: categoria?.icon ?? 'tag',
          color: categoria?.color ?? null,
          tipo: tipoDeImporte(movimiento),
          importe: this.store.money(Math.abs(movimiento.amount)),
          confirmado: movimiento.status === 'confirmed',
        };
      });
  });

  readonly grupos = computed(() =>
    agruparPorDia(this.filas(), this.store.hoy(), this.store.preferences().locale, {
      hoy: this.i18n.t('day.today'),
      ayer: this.i18n.t('day.yesterday'),
    }),
  );

  readonly verTodosParams = computed(() => {
    const periodo = periodoDeLaEscala(this.periodo.scale(), this.periodo.range().start);
    const cuenta = this.datos().accountId();
    return cuenta === 'all' ? { periodo } : { periodo, cuenta };
  });

  fechaCorta(fecha: string): string {
    return new Intl.DateTimeFormat(this.store.preferences().locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${fecha}T12:00:00Z`));
  }

  abrir(id: string): void {
    if (this.puedeAbrirDetalle()) this.store.inspect('movement', id);
  }
}
