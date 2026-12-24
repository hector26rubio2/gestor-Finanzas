import { PlanningFachada } from '../../planning.fachada';
import { Component, computed, inject, input, output } from '@angular/core';
import { FormField, FormRoot } from '@angular/forms/signals';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { CategoryIconComponent } from '@ui/category-icon';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { MontoInputDirective } from '@ui/monto-input';

@Component({
  selector: 'fin-plan-presupuesto-detalle',
  imports: [
    BarraDeAvanceComponent,
    CategoryIconComponent,
    ConfirmDialogComponent,
    FieldComponent,
    FormField,
    FormRoot,
    HlmButton,
    HlmInput,
    IconComponent,
    MontoInputDirective,
  ],
  host: { class: 'grid min-w-0 content-start gap-5', 'data-slot': 'plan-presupuesto-detalle' },
  template: `
    @if (fila(); as f) {
      <header class="flex min-w-0 items-center gap-3">
        <span
          class="grid size-12 flex-none place-items-center rounded-xl text-xl"
          [style.background]="fondo()"
          [style.color]="f.categoria.color"
          aria-hidden="true"
          ><fin-category-icon [icon]="f.categoria.icon"
        /></span>
        <h2 class="min-w-0 flex-1 text-lg font-bold break-words">{{ f.categoria.name }}</h2>
        @if (conCierre()) {
          <button
            hlmBtn
            variant="ghost"
            type="button"
            class="size-11 flex-none p-0"
            data-slot="cerrar-panel"
            [attr.aria-label]="b.i18n.t('overlay.close')"
            (click)="cerrar.emit()"
          >
            <fin-icon name="close" />
          </button>
        }
      </header>
      @if (f.estado; as estado) {
        <section class="grid gap-3 rounded-xl bg-muted/60 p-4" data-slot="avance-detalle">
          <dl class="flex flex-wrap justify-between gap-x-4 gap-y-2">
            <div class="grid gap-0.5">
              <dt class="text-sm text-muted-foreground">{{ b.i18n.t('planning.tablet.budgets.spent') }}</dt>
              <dd class="text-xl font-bold tabular-nums">{{ b.dinero(f.gastado) }}</dd>
            </div>
            <div class="grid gap-0.5">
              <dt class="text-sm text-muted-foreground">{{ b.i18n.t('planning.tablet.budgets.limit') }}</dt>
              <dd class="text-xl font-bold tabular-nums">{{ b.dinero(f.limite ?? 0) }}</dd>
            </div>
          </dl>
          <div class="flex items-center gap-3">
            <fin-barra-de-avance
              class="min-w-0 flex-1"
              grosor="gruesa"
              [porcentaje]="estado.porcentaje"
              [nivel]="estado.nivel"
              [etiqueta]="b.i18n.t('budgets.progress.aria', { name: f.categoria.name, percent: estado.porcentaje })"
            />
            <b class="w-12 flex-none text-end text-sm tabular-nums">{{ estado.porcentaje }} %</b>
          </div>
          <p class="text-sm font-medium" [class.text-destructive]="estado.nivel === 'excedido'">
            {{ b.textoDeEstado(f) }}
          </p>
        </section>
      } @else {
        <p class="text-base text-muted-foreground">
          @if (f.monedaAjena) {
            {{ b.i18n.t('budgets.otherCurrency', { currency: f.monedaAjena, base: b.store.baseCurrency() }) }}
          } @else {
            {{ b.i18n.t('budgets.noLimit') }}
            @if (f.gastado > 0) {
              · {{ b.i18n.t('budgets.spentThisMonth', { amount: b.dinero(f.gastado) }) }}
            }
          }
        </p>
      }
      @if (b.editando() === f.categoria.id) {
        <form class="grid gap-3" [formRoot]="b.formulario" data-slot="formulario-de-limite">
          <fin-field
            [label]="b.i18n.t('budgets.field.limit', { currency: b.store.baseCurrency() })"
            [error]="b.errorDeCampo()"
          >
            <input hlmInput data-slot="limite" finMonto step="any" [formField]="b.formulario.limite" />
          </fin-field>
          <div class="flex flex-wrap justify-end gap-2">
            <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="b.cancelar()">
              {{ b.i18n.t('budgets.cancel') }}
            </button>
            <button hlmBtn type="submit" class="min-h-11" [disabled]="b.presupuestos.guardando() === f.categoria.id">
              {{ b.i18n.t('budgets.save') }}
            </button>
          </div>
        </form>
      } @else if (b.puedeEditar()) {
        <div class="flex flex-wrap gap-2" data-slot="acciones-del-presupuesto">
          <button
            hlmBtn
            type="button"
            class="min-h-11 rounded-xl font-semibold"
            data-slot="editar-presupuesto"
            (click)="b.editar(f)"
          >
            <fin-icon name="edit" />
            {{ b.i18n.t(b.tieneLimite(f) ? 'budgets.editAria' : 'budgets.setAria', { name: f.categoria.name }) }}
          </button>
          @if (b.tieneLimite(f)) {
            <button
              hlmBtn
              variant="ghost"
              type="button"
              class="min-h-11 text-destructive"
              data-slot="quitar-limite"
              [attr.aria-label]="b.i18n.t('budgets.deleteAria', { name: f.categoria.name })"
              [disabled]="b.presupuestos.guardando() === f.categoria.id"
              (click)="b.porQuitar.set(f)"
            >
              <fin-icon name="trash" />{{ b.i18n.t('budgets.delete') }}
            </button>
          }
        </div>
      }
    } @else {
      <p class="py-8 text-center text-base text-muted-foreground" data-slot="sin-seleccion">
        {{ b.i18n.t('planning.tablet.budgets.pick') }}
      </p>
    }
    <fin-confirm-dialog
      [open]="b.porQuitar() !== null"
      [title]="b.i18n.t('budgets.confirm.title', { name: b.porQuitar()?.categoria?.name ?? '' })"
      [description]="b.i18n.t('budgets.confirm.detail')"
      [confirmLabel]="b.i18n.t('budgets.delete')"
      [cancelLabel]="b.i18n.t('budgets.cancel')"
      (confirmed)="b.quitar()"
      (dismissed)="b.porQuitar.set(null)"
    />
  `,
})
export class PlanPresupuestoDetalleComponent {
  protected readonly b = inject(PlanningFachada).presupuestos;
  readonly categoriaId = input<string | null>(null);
  readonly conCierre = input(false);
  readonly cerrar = output<void>();
  protected readonly fila = computed(() => this.b.filas().find((f) => f.categoria.id === this.categoriaId()) ?? null);
  protected readonly fondo = computed(
    () => `color-mix(in srgb, ${this.fila()?.categoria.color ?? 'var(--primary)'} 16%, var(--surface))`,
  );
}
