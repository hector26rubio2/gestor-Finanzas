import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { type Compromiso, CompromisosService, type TipoDeCompromiso } from '@core/compromisos';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { CuotasDeTarjetas } from '@shared/tarjetas';
import type { TonoDeEstado } from '@ui/chips';

export interface CompromisoPresentado {
  readonly id: string;
  readonly compromiso: Compromiso;
  readonly titulo: string;
  readonly estado: string;
  readonly tono: TonoDeEstado;
  readonly monto: string | null;
  readonly fecha: string;
  readonly icono: string;
  readonly claseDeIcono: string;
}

const ICONO_DE_TIPO: Readonly<Record<TipoDeCompromiso, string>> = {
  'pago-tarjeta': 'accounts',
  'corte-tarjeta': 'calendar',
  'cuota-obligacion': 'people',
  recurrente: 'repeat',
  'accion-de-plan': 'planning',
};

const CLASE_DE_TIPO: Readonly<Record<TipoDeCompromiso, string>> = {
  'pago-tarjeta': 'bg-warning-soft text-warning',
  'corte-tarjeta': 'bg-muted text-muted-foreground',
  'cuota-obligacion': 'bg-info-soft text-primary',
  recurrente: 'bg-accent text-primary',
  'accion-de-plan': 'bg-info-soft text-primary',
};

const TONO_DE_ESTADO: Readonly<Record<Compromiso['estado'], TonoDeEstado>> = {
  vencido: 'peligro',
  pendiente: 'aviso',
  programado: 'info',
  pagado: 'exito',
  'sin-confirmar': 'neutro',
};

@Injectable({ providedIn: 'root' })
export class PresentadorDeCompromisos {
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  private readonly compromisos = inject(CompromisosService);
  private readonly cuotasDeTarjetas = inject(CuotasDeTarjetas);
  private readonly router = inject(Router);
  private readonly inspeccionDePendientes = signal<ReturnType<AppStore['inspector']>>(null);
  readonly inspectorCompactoDePendientes = computed(() => {
    const origen = this.inspeccionDePendientes();
    return origen !== null && this.store.inspector() === origen;
  });

  presentar(original: Compromiso): CompromisoPresentado {
    const compromiso = this.cuotasDeTarjetas.conCuotaDelMes(original);
    const cerrado = compromiso.tipo === 'corte-tarjeta' && compromiso.estado === 'pagado';
    return {
      id: compromiso.id,
      compromiso,
      titulo: this.titulo(compromiso),
      estado: this.compromisos.estado(compromiso),
      tono: cerrado ? 'neutro' : TONO_DE_ESTADO[compromiso.estado],
      monto: compromiso.monto === null ? null : this.store.money(compromiso.monto, compromiso.moneda),
      fecha: compromiso.tipo === 'accion-de-plan' ? this.mes(compromiso.fecha) : this.fecha(compromiso.fecha),
      icono: ICONO_DE_TIPO[compromiso.tipo],
      claseDeIcono: CLASE_DE_TIPO[compromiso.tipo],
    };
  }

  presentarTodos(compromisos: readonly Compromiso[]): CompromisoPresentado[] {
    return compromisos.map((compromiso) => this.presentar(compromiso));
  }

  inspeccionar(compromiso: Compromiso): void {
    if (compromiso.tipo === 'recurrente') return;
    if (compromiso.personaId) this.store.inspect('person', compromiso.personaId);
    else if (compromiso.cuentaId) this.store.inspect('account', compromiso.cuentaId);
  }

  abrir(compromiso: Compromiso, desdePendientes = false): void {
    const esInspeccionable = compromiso.tipo !== 'recurrente' && (compromiso.personaId || compromiso.cuentaId);
    if (desdePendientes && esInspeccionable) {
      this.inspeccionar(compromiso);
      this.inspeccionDePendientes.set(this.store.inspector());
      return;
    }
    this.inspeccionDePendientes.set(null);
    const ruta = compromiso.ruta ?? '/calendar';
    if (compromiso.tipo === 'recurrente') this.store.selectedCalendarDate.set(compromiso.fecha);
    const despues = () => this.inspeccionar(compromiso);
    if (this.router.url.split('?')[0] === ruta) despues();
    else void this.router.navigateByUrl(ruta).then(despues);
  }

  private titulo(compromiso: Compromiso): string {
    const base = this.compromisos.titulo(compromiso);
    return compromiso.cantidad && compromiso.cantidad > 1
      ? `${base} · ${this.i18n.t('compromisos.cuotasVencidas', { count: compromiso.cantidad })}`
      : base;
  }

  private mes(iso: string): string {
    return new Intl.DateTimeFormat(this.store.preferences().locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${iso}T12:00:00Z`));
  }

  private fecha(iso: string): string {
    if (iso === this.store.hoy()) return this.i18n.t('summary.agenda.today');
    return new Intl.DateTimeFormat(this.store.preferences().locale, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${iso}T12:00:00Z`));
  }
}
