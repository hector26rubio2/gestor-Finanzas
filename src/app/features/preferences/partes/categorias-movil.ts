import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import { CategoryIconComponent } from '@ui/category-icon';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PreferencesFachada } from '../preferences-fachada';

@Component({
  selector: 'app-categorias-movil',
  imports: [
    CategoryIconComponent,
    EmptyStateComponent,
    HlmButton,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuTrigger,
    NgTemplateOutlet,
    IconComponent,
    SegmentedComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'categorias-movil' },
  template: `
    <fin-segmented
      data-tour="preferencias-categorias"
      [anchoCompleto]="true"
      [value]="fachada.tipoDeCategoria()"
      [options]="fachada.pestanasDeCategoria()"
      [ariaLabel]="fachada.i18n.t('preferences.categories.tabsAria')"
      (valueChange)="elegirTipo($event)"
    />
    @if (fachada.categoriasDelTipo().length) {
      <ul data-slot="lista-categorias" class="divide-y divide-border">
        @for (category of fachada.categoriasDelTipo(); track category.id) {
          <li class="flex items-center gap-1">
            @if (fachada.can(fachada.P.cuentas.categorias.editar)) {
              <button
                type="button"
                class="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-lg text-start focus-visible:outline-2 focus-visible:outline-ring"
                [attr.aria-label]="fachada.i18n.t('preferences.categories.editAria', { name: category.name })"
                (click)="fachada.store.form.set({ kind: 'category', targetId: category.id })"
              >
                <ng-container [ngTemplateOutlet]="fila" [ngTemplateOutletContext]="{ $implicit: category }" />
                <fin-icon name="next" class="text-muted-foreground" />
              </button>
              <ng-template #opcionesDeCategoria>
                <div hlmDropdownMenu class="min-w-[200px]" data-slot="menu-de-categoria">
                  <button
                    hlmDropdownMenuItem
                    type="button"
                    class="min-h-11"
                    data-testid="desactivar-categoria"
                    (triggered)="fachada.porDesactivar.set(category)"
                  >
                    <fin-icon name="trash" /> {{ fachada.i18n.t('preferences.categories.deactivate') }}
                  </button>
                </div>
              </ng-template>
              <button
                hlmBtn
                type="button"
                variant="ghost"
                size="icon"
                class="size-11 flex-none rounded-full text-muted-foreground"
                aria-haspopup="menu"
                [attr.aria-label]="fachada.i18n.t('preferences.categories.moreAria', { name: category.name })"
                [hlmDropdownMenuTrigger]="opcionesDeCategoria"
                align="end"
              >
                <fin-icon name="more" class="[--icon-size:20px]" />
              </button>
            } @else {
              <div class="flex min-h-14 min-w-0 flex-1 items-center gap-3">
                <ng-container [ngTemplateOutlet]="fila" [ngTemplateOutletContext]="{ $implicit: category }" />
              </div>
            }
          </li>
        }
      </ul>
    } @else {
      <fin-empty
        icon="tag"
        [title]="
          fachada.i18n.t(
            fachada.tipoDeCategoria() === '2'
              ? 'preferences.categories.emptyExpense'
              : 'preferences.categories.emptyIncome'
          )
        "
        [detail]="fachada.i18n.t('preferences.categories.emptyDetail')"
      />
    }
    <ng-template #fila let-category>
      <span
        class="grid size-10 flex-none place-items-center rounded-xl text-sm"
        [style.background]="category.color"
        aria-hidden="true"
        ><fin-category-icon class="text-white" [icon]="category.icon"
      /></span>
      <span class="min-w-0 flex-1 truncate font-medium">{{ category.name }}</span>
    </ng-template>
  `,
})
export class CategoriasMovilComponent {
  protected readonly fachada = inject(PreferencesFachada);

  protected elegirTipo(valor: string): void {
    this.fachada.tipoDeCategoria.set(valor === '1' ? '1' : '2');
  }
}
