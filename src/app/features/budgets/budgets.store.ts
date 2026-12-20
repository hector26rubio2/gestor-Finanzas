import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBudget, ApiWritesBus, BudgetsApi } from '@core/api';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { montoDeApi } from '@shared/presupuestos';

export type EstadoDeCarga = 'inactivo' | 'cargando' | 'listo' | 'error';

@Injectable({ providedIn: 'root' })
export class BudgetsStore {
  private readonly api = inject(BudgetsApi);
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);

  private readonly escrituras = inject(ApiWritesBus);
  private readonly solicitado = signal(false);
  private readonly ambito = computed(() => {
    const org = this.store.organization()?.id;
    const persona = this.store.user()?.id;
    return org && persona && this.store.remoteState() === 'ready' ? JSON.stringify([org, persona]) : null;
  });
  private readonly consulta = computed(() =>
    JSON.stringify([this.ambito(), this.store.hoy(), this.escrituras.version()]),
  );
  private readonly guardado = signal<{ ambito: string; items: readonly ApiBudget[] } | null>(null);
  private claveLeida: string | null = null;
  private pedido = 0;
  readonly items = computed<readonly ApiBudget[]>(() => {
    const cache = this.guardado();
    return cache && cache.ambito === this.ambito() ? cache.items : [];
  });
  readonly estado = signal<EstadoDeCarga>('inactivo');
  readonly guardando = signal<string | null>(null);
  readonly errorDeGuardado = signal('');
  readonly cargando = computed(() => this.estado() === 'cargando' || this.estado() === 'inactivo');

  private readonly actualizarTrasEscrituras = effect(() => {
    if (!this.solicitado()) return;
    this.consulta();
    untracked(() => void this.asegurarCarga());
  });

  async asegurarCarga(): Promise<void> {
    this.solicitado.set(true);
    if (this.claveLeida === this.consulta() && this.estado() !== 'error') return;
    await this.recargar();
  }

  async recargar(): Promise<void> {
    const ambito = this.ambito();
    const pedido = ++this.pedido;
    if (!ambito) {
      this.claveLeida = null;
      this.guardado.set(null);
      this.estado.set('inactivo');
      return;
    }
    const clave = this.consulta();
    this.claveLeida = clave;
    this.estado.set('cargando');
    try {
      const items = await firstValueFrom(this.api.budgets());
      if (pedido !== this.pedido || clave !== this.consulta()) return;
      this.guardado.set({ ambito, items });
      this.estado.set('listo');
    } catch {
      if (pedido !== this.pedido || clave !== this.consulta()) return;
      this.estado.set('error');
    }
  }

  async fijar(categoryId: string, limite: number): Promise<boolean> {
    return this.escribir(categoryId, async () => {
      const ambito = this.ambito();
      const moneda = this.store.baseCurrency();
      const guardado = await firstValueFrom(
        this.api.setBudget(categoryId, { amount: montoDeApi(limite, moneda), currency: moneda }),
      );
      if (ambito && ambito === this.ambito())
        this.guardado.set({
          ambito,
          items: [...this.items().filter((item) => item.category.id !== categoryId), guardado],
        });
    });
  }

  async quitar(categoryId: string): Promise<boolean> {
    return this.escribir(categoryId, async () => {
      const ambito = this.ambito();
      await firstValueFrom(this.api.deleteBudget(categoryId));
      if (ambito && ambito === this.ambito())
        this.guardado.set({ ambito, items: this.items().filter((item) => item.category.id !== categoryId) });
    });
  }

  private async escribir(categoryId: string, accion: () => Promise<void>): Promise<boolean> {
    this.guardando.set(categoryId);
    this.errorDeGuardado.set('');
    try {
      await accion();
      return true;
    } catch (error) {
      this.errorDeGuardado.set(error instanceof Error ? error.message : this.i18n.t('budgets.error.save'));
      return false;
    } finally {
      this.guardando.set(null);
    }
  }
}
