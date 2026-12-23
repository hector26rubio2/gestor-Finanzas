import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FinanceApiClient } from '@core/api/api-client';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { AppStore, CAPABILITIES } from './store';
import { renombrarEnMovimientos } from './catalog-mappers';

export const COLOR_PREDETERMINADO_CATEGORIA = '#64748b';
export type AparienciaDeCategoria = Readonly<{ icono?: string; color?: string }>;

/** Comandos de alta/edición de categorías, con renombrado propagado a los movimientos. */
@Injectable({ providedIn: 'root' })
export class CategoriesCommands {
  private readonly capabilities = inject(CAPABILITIES);

  constructor(
    private readonly store: AppStore,
    private readonly client: FinanceApiClient,
    private readonly i18n: I18nService,
  ) {}

  async createCategory(name: string, color: string, icon: string, kind: 'income' | 'expense' = 'expense') {
    await this.crear(name, color, icon, kind);
    this.store.form.set(null);
    this.store.toast.set(this.i18n.t('toast.category.created', { name }));
  }

  async createCategoryInline(name: string, kind: 'income' | 'expense', apariencia: AparienciaDeCategoria = {}) {
    const nombre = name.trim();
    if (!nombre) throw new Error(this.i18n.t('form.management.error.nameRequired'));
    const creada = await this.crear(
      nombre,
      apariencia.color ?? COLOR_PREDETERMINADO_CATEGORIA,
      apariencia.icono ?? 'tag',
      kind,
    );
    this.store.toast.set(this.i18n.t('toast.category.created', { name: nombre }));
    return creada;
  }

  async crear(name: string, color: string, icon: string, kind: 'income' | 'expense') {
    const type = kind === 'income' ? 1 : 2;
    const created = await firstValueFrom(this.client.createCategory({ name, type, color, icon }));
    this.store.categories.update((items) => [...items.filter((item) => item.id !== created.id), created]);
    return created;
  }

  async updateCategory(id: string, changes: { name: string; color: string; icon: string }) {
    const name = changes.name.trim();
    if (!name) throw new Error(this.i18n.t('form.management.error.nameRequired'));
    const actual = this.store.categories().find((category) => category.id === id);
    if (!actual) throw new Error(this.i18n.t('form.error.notFound'));
    const guardada = await firstValueFrom(
      this.client.updateCategory(id, {
        name,
        color: changes.color,
        icon: changes.icon,
        parent: actual.parent,
        isActive: actual.isActive,
      }),
    );
    this.store.categories.update((items) => items.map((item) => (item.id === id ? guardada : item)));
    if (actual.name !== guardada.name)
      this.store.data.update((data) => ({
        ...data,
        movements: renombrarEnMovimientos(data.movements, 'category', actual.name, guardada.name),
      }));
    this.store.form.set(null);
    this.store.toast.set(this.i18n.t('toast.category.updated', { name: guardada.name }));
  }

  async desactivarCategoria(id: string) {
    if (!this.capabilities.allows(P.cuentas.categorias.editar)) throw new Error(this.i18n.t('form.error.forbidden'));
    const actual = this.store.categories().find((category) => category.id === id);
    if (!actual) throw new Error(this.i18n.t('form.error.notFound'));
    const guardada = await firstValueFrom(
      this.client.updateCategory(id, {
        name: actual.name,
        color: actual.color,
        icon: actual.icon,
        parent: actual.parent,
        isActive: false,
      }),
    );
    this.store.categories.update((items) => items.map((item) => (item.id === id ? guardada : item)));
    this.store.toast.set(this.i18n.t('toast.category.deactivated', { name: guardada.name }));
  }
}
