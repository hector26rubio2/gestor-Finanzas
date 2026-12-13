import { Component, inject } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { CategoryIconComponent } from '@ui/category-icon';
import { PreferencesFachada } from '../preferences-fachada';

@Component({
  selector: 'app-seccion-de-categorias',
  imports: [HlmCard, HlmButton, IconComponent, CategoryIconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'seccion-de-categorias' },
  template: `
    <article hlmCard class="gap-3 p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 data-tour="preferencias-categorias" class="text-base font-semibold">
            {{ fachada.i18n.t('preferences.categories.title') }}
          </h2>
          <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.categories.description') }}</p>
        </div>
        @if (fachada.can(fachada.P.cuentas.categorias.crear)) {
          <button hlmBtn variant="outline" (click)="fachada.store.form.set({ kind: 'category' })">
            <fin-icon name="plus" /> {{ fachada.i18n.t('preferences.categories.newButton') }}
          </button>
        }
      </div>
      @for (grupo of fachada.categoryGroups(); track grupo.type) {
        <h3 class="mt-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{{ grupo.label }}</h3>
        <ul data-slot="lista-categorias" class="divide-y divide-border">
          @for (category of grupo.items; track category.id) {
            <li class="flex items-center gap-2.5 px-3 py-2">
              <span
                class="grid size-7 flex-none place-items-center rounded-full text-sm"
                [style.background]="category.color"
                aria-hidden="true"
                ><fin-category-icon class="text-white" [icon]="category.icon"
              /></span>
              <span class="min-w-0 flex-1 truncate text-sm">{{ category.name }}</span>
              @if (fachada.can(fachada.P.cuentas.categorias.editar)) {
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon-sm"
                  class="max-[599.98px]:size-11"
                  [attr.aria-label]="fachada.i18n.t('preferences.categories.editAria', { name: category.name })"
                  (click)="fachada.store.form.set({ kind: 'category', targetId: category.id })"
                >
                  <fin-icon name="edit" />
                </button>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon-sm"
                  class="max-[599.98px]:size-11"
                  data-testid="desactivar-categoria"
                  [attr.aria-label]="fachada.i18n.t('preferences.categories.deactivateAria', { name: category.name })"
                  (click)="fachada.porDesactivar.set(category)"
                >
                  <fin-icon name="trash" />
                </button>
              }
            </li>
          }
        </ul>
      } @empty {
        <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.categories.empty') }}</p>
      }
    </article>
  `,
})
export class SeccionDeCategoriasComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
