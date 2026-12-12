import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import type { ApiInvestmentOperation, ApiValuation } from '@core/api';
import { I18nService } from '@core/i18n';
import { AppStore, type Investment } from '@core/state';
import { parseMoney } from '@core/utils';
import { fechaCorta, presentacionDeInstrumento } from '@shared/utils';
import { IconComponent } from '@ui/icon';

import { type DatoDeFicha, presentacionDeOperacion, presentacionDeValorizacion } from './historial-de-inversion';

@Component({
  selector: 'fin-inspector-inversion-movil',
  imports: [HlmButton, HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid min-w-0 gap-5', 'data-slot': 'ficha-de-inversion-movil' },
  template: `
    <header class="flex min-w-0 items-start gap-3">
      <span
        class="grid size-12 shrink-0 place-items-center rounded-xl"
        [class]="instrumento().tinte"
        data-slot="icono-de-instrumento"
      >
        <fin-icon [name]="instrumento().icono" class="[--icon-size:24px]" />
      </span>
      <div class="grid min-w-0 flex-1 content-start">
        <p class="line-clamp-2 text-lg font-semibold [overflow-wrap:anywhere]" data-slot="nombre-de-inversion">
          {{ inversion().name }}
        </p>
        <small class="truncate text-xs text-muted-foreground">{{ inversion().type }}</small>
      </div>
      @if (puedeEditar()) {
        <ng-template #menuDeFicha>
          <div hlmDropdownMenu class="min-w-[200px]" data-slot="menu-de-ficha">
            <button hlmDropdownMenuItem type="button" class="min-h-11" (triggered)="editar.emit()">
              <fin-icon name="edit" /> {{ i18n.t('workspace.actions.edit') }}
            </button>
          </div>
        </ng-template>
        <button
          hlmBtn
          type="button"
          variant="ghost"
          size="icon"
          class="-me-2 size-11 shrink-0 rounded-full"
          data-slot="opciones-de-ficha"
          aria-haspopup="menu"
          align="end"
          [attr.aria-label]="i18n.t('form.movement.moreOptions')"
          [hlmDropdownMenuTrigger]="menuDeFicha"
        >
          <fin-icon name="more" class="[--icon-size:22px]" />
        </button>
      }
    </header>
    <p
      data-slot="valor-de-inversion"
      class="-mt-2 block max-w-full text-[2rem] leading-tight font-bold tabular-nums [overflow-wrap:anywhere]"
    >
      {{ valor() }}
    </p>
    @if (datos().length) {
      <dl
        data-tour="detalle-datos"
        class="grid grid-cols-2 gap-2 [&>div]:min-w-0 [&_dd]:[overflow-wrap:anywhere]"
        data-slot="datos-de-inversion"
      >
        @for (dato of datos(); track dato.etiqueta) {
          <div class="rounded-card bg-background p-3">
            <dt class="text-xs text-muted-foreground">{{ dato.etiqueta }}</dt>
            <dd class="text-sm font-bold tabular-nums" [class]="dato.clase">{{ dato.valor }}</dd>
          </div>
        }
      </dl>
    }
    <section
      data-tour="detalle-operaciones"
      class="grid min-w-0 gap-1"
      [attr.aria-label]="i18n.t('workspace.investment.operations.title')"
    >
      <h3 class="text-base font-bold">{{ i18n.t('workspace.investment.operations.title') }}</h3>
      @if (fallo()) {
        <p class="text-xs text-destructive" role="alert">{{ i18n.t('workspace.investment.history.loadFailed') }}</p>
      }
      <ul class="divide-y divide-border">
        @for (operacion of operaciones() ?? []; track $index) {
          @let p = presentacion(operacion.type);
          <li
            class="flex min-h-14 min-w-0 items-center gap-3 py-2"
            data-slot="fila-de-operacion"
            [class.opacity-60]="operacion.reversedBy"
            [attr.data-reversada]="operacion.reversedBy ? 'true' : null"
          >
            <span class="grid size-10 shrink-0 place-items-center rounded-xl" [class]="p.tinte">
              <fin-icon [name]="p.icono" class="[--icon-size:20px]" />
            </span>
            <span class="grid min-w-0 flex-1">
              <b class="truncate text-sm" [class.line-through]="operacion.reversedBy">{{
                i18n.t('form.investment.operation.type.' + p.clave)
              }}</b>
              <small class="truncate text-xs text-muted-foreground"
                >{{ fecha(operacion.date) }}
                @if (operacion.reversedBy) {
                  · {{ i18n.t('workspace.investment.reversed') }}
                }
              </small>
            </span>
            <b
              class="shrink-0 text-sm tabular-nums"
              [class]="operacion.reversedBy ? '' : p.claseDeImporte"
              [class.line-through]="operacion.reversedBy"
              >{{ p.signo }}{{ dinero(operacion.amount) }}</b
            >
            @if (operacion.movement && !operacion.reversedBy && puedeReversar()) {
              <ng-template #menuDeOperacion>
                <div hlmDropdownMenu class="min-w-[200px]">
                  <button
                    hlmDropdownMenuItem
                    type="button"
                    class="min-h-11"
                    data-testid="reversar-operacion"
                    (triggered)="reversarOperacion.emit(operacion)"
                  >
                    <fin-icon name="undo" /> {{ i18n.t('workspace.investment.reverse') }}
                  </button>
                </div>
              </ng-template>
              <button
                hlmBtn
                type="button"
                variant="ghost"
                size="icon"
                class="-me-2 size-11 shrink-0 rounded-full"
                aria-haspopup="menu"
                align="end"
                [attr.aria-label]="i18n.t('form.movement.moreOptions')"
                [hlmDropdownMenuTrigger]="menuDeOperacion"
              >
                <fin-icon name="more" class="[--icon-size:20px]" />
              </button>
            }
          </li>
        } @empty {
          @if (operaciones() !== null) {
            <li class="py-2 text-xs text-muted-foreground">{{ i18n.t('workspace.investment.operations.empty') }}</li>
          }
        }
      </ul>
    </section>
    <section
      data-tour="detalle-valorizaciones"
      class="grid min-w-0 gap-1"
      [attr.aria-label]="i18n.t('workspace.investment.valuations.title')"
    >
      <h3 class="text-base font-bold">{{ i18n.t('workspace.investment.valuations.title') }}</h3>
      <ul class="divide-y divide-border">
        @for (valorizacion of valorizaciones() ?? []; track valorizacion.id) {
          @let v = presentacionDeFuente(valorizacion.source);
          <li
            class="flex min-h-14 min-w-0 items-center gap-3 py-2"
            data-slot="fila-de-valorizacion"
            [class.opacity-60]="valorizacion.voided"
            [attr.data-anulada]="valorizacion.voided ? 'true' : null"
          >
            <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
              <fin-icon [name]="v.icono" class="[--icon-size:20px]" />
            </span>
            <span class="grid min-w-0 flex-1">
              <b class="truncate text-sm" [class.line-through]="valorizacion.voided">{{
                i18n.t('form.investment.valuation.source.' + v.clave)
              }}</b>
              <small class="truncate text-xs text-muted-foreground"
                >{{ fecha(valorizacion.date) }}
                @if (valorizacion.reference) {
                  · {{ valorizacion.reference }}
                }
                @if (valorizacion.voided) {
                  · {{ i18n.t('workspace.investment.voided') }}
                }
              </small>
            </span>
            <b class="shrink-0 text-sm tabular-nums" [class.line-through]="valorizacion.voided">{{
              dinero(valorizacion.value)
            }}</b>
            @if (!valorizacion.voided && puedeReversar()) {
              <ng-template #menuDeValorizacion>
                <div hlmDropdownMenu class="min-w-[200px]">
                  <button
                    hlmDropdownMenuItem
                    type="button"
                    class="min-h-11"
                    data-testid="anular-valorizacion"
                    (triggered)="anularValorizacion.emit(valorizacion)"
                  >
                    <fin-icon name="close" /> {{ i18n.t('workspace.investment.void') }}
                  </button>
                </div>
              </ng-template>
              <button
                hlmBtn
                type="button"
                variant="ghost"
                size="icon"
                class="-me-2 size-11 shrink-0 rounded-full"
                aria-haspopup="menu"
                align="end"
                [attr.aria-label]="i18n.t('form.movement.moreOptions')"
                [hlmDropdownMenuTrigger]="menuDeValorizacion"
              >
                <fin-icon name="more" class="[--icon-size:20px]" />
              </button>
            }
          </li>
        } @empty {
          @if (valorizaciones() !== null) {
            <li class="py-2 text-xs text-muted-foreground">{{ i18n.t('workspace.investment.valuations.empty') }}</li>
          }
        }
      </ul>
    </section>
  `,
})
export class InspectorInversionMovilComponent {
  protected readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  readonly inversion = input.required<Investment>();
  readonly datos = input<readonly DatoDeFicha[]>([]);
  readonly operaciones = input<readonly ApiInvestmentOperation[] | null>(null);
  readonly valorizaciones = input<readonly ApiValuation[] | null>(null);
  readonly fallo = input(false);
  readonly puedeEditar = input(false);
  readonly puedeReversar = input(false);
  readonly editar = output<void>();
  readonly reversarOperacion = output<ApiInvestmentOperation>();
  readonly anularValorizacion = output<ApiValuation>();

  protected readonly instrumento = computed(() => presentacionDeInstrumento(this.inversion().type));
  protected readonly valor = computed(() => this.store.money(this.inversion().value, this.inversion().currency));
  protected readonly presentacion = presentacionDeOperacion;
  protected readonly presentacionDeFuente = presentacionDeValorizacion;

  protected fecha(iso: string): string {
    return fechaCorta(iso, this.store.preferences().locale);
  }

  protected dinero(monto: { amount: string; currency: string }): string {
    return this.store.money(parseMoney(monto), monto.currency);
  }
}
