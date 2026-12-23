import { Component, computed, inject, input } from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon';
import { HlmButton } from '@spartan-ng/helm/button';
import { MovementsFachada } from '../movements.fachada';

@Component({
  selector: 'app-agrupar-movimientos',
  imports: [HlmButton, HlmTooltip, IconComponent],
  host: { class: 'inline-flex shrink-0 items-center gap-1' },
  template: `
    @if (!soloPlegado()) {
      <button
        hlmBtn
        variant="outline"
        size="sm"
        type="button"
        data-slot="agrupar-movimientos-por-dia"
        class="h-10 shrink-0 px-3 aria-pressed:border-primary aria-pressed:bg-accent pointer-coarse:min-h-11"
        [class]="soloIcono() ? 'size-11 min-h-11 min-w-11 p-0' : ''"
        [attr.aria-label]="f.i18n.t('movements.groups.byDay')"
        [hlmTooltip]="f.i18n.t('movements.groups.byDay')"
        [tooltipDisabled]="!soloIcono()"
        [attr.aria-pressed]="f.agruparPorDia()"
        (click)="f.alternarAgruparPorDia()"
      >
        @if (soloIcono()) {
          <fin-icon name="calendar" aria-hidden="true" />
        } @else {
          {{ f.i18n.t('movements.groups.byDay') }}
        }
      </button>
    }
    @if (conPlegadoTotal() && f.agruparPorDia() && f.gruposDeDias().length) {
      <button
        hlmBtn
        type="button"
        variant="outline"
        size="icon"
        class="size-11 min-h-11 min-w-11 rounded-lg"
        data-slot="plegar-dias-movimientos-tableta"
        [attr.aria-label]="etiquetaPlegar()"
        [hlmTooltip]="etiquetaPlegar()"
        (click)="alternarTodos()"
      >
        <fin-icon [name]="todosPlegados() ? 'chevronDown' : 'chevronUp'" aria-hidden="true" />
      </button>
    }
  `,
})
export class AgruparMovimientosComponent {
  readonly soloIcono = input(false);
  readonly conPlegadoTotal = input(false);
  readonly soloPlegado = input(false);
  protected readonly f = inject(MovementsFachada);
  protected readonly todosPlegados = computed(() =>
    this.f.gruposDeDias().every((grupo) => this.f.diasContraidos().has(grupo.fecha)),
  );
  protected readonly etiquetaPlegar = computed(() =>
    this.f.i18n.t(this.todosPlegados() ? 'movements.groups.expandAll' : 'movements.groups.collapseAll'),
  );

  protected alternarTodos(): void {
    const expandir = this.todosPlegados();
    const plegados = this.f.diasContraidos();
    for (const grupo of this.f.gruposDeDias()) {
      if (plegados.has(grupo.fecha) === expandir) this.f.alternarDia(grupo.fecha);
    }
  }
}
