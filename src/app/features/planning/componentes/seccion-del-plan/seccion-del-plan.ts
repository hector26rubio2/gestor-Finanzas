import { NgTemplateOutlet } from '@angular/common';
import { Component, input, linkedSignal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';

let secuencia = 0;

@Component({
  selector: 'fin-seccion-del-plan',
  imports: [HlmButton, IconComponent, NgTemplateOutlet],
  template: `
    <ng-template #contenido><ng-content /></ng-template>
    @if (plegable() && spartan()) {
      <section class="min-w-0 rounded-xl border border-border bg-background/50" data-slot="seccion-plegable">
        <button
          hlmBtn
          type="button"
          variant="ghost"
          class="h-auto min-h-10 pointer-coarse:min-h-11 w-full justify-between px-3 py-2 text-start"
          [attr.data-tour]="guia() || null"
          [attr.aria-expanded]="expandida()"
          [attr.aria-controls]="contenidoId"
          (click)="expandida.set(!expandida())"
        >
          <span class="grid min-w-0 flex-1 gap-0.5 whitespace-normal">
            <span>{{ titulo() }}</span>
            @if (resumen()) {
              <span class="text-xs font-normal tabular-nums">{{ resumen() }}</span>
            }
          </span>
          <fin-icon name="chevronDown" class="shrink-0 text-muted-foreground" [class.rotate-180]="expandida()" />
        </button>
        <div [id]="contenidoId" [hidden]="!expandida()" class="px-3 pb-3 pt-1" [class.px-1!]="compacta()">
          <ng-container *ngTemplateOutlet="contenido" />
        </div>
      </section>
    } @else if (plegable()) {
      <details class="group rounded-card bg-background" [open]="abierta()" data-slot="seccion-plegable">
        <summary
          [attr.data-tour]="guia() || null"
          class="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
        >
          <span class="min-w-0 flex-1 truncate">{{ titulo() }}</span>
          @if (resumen()) {
            <span class="flex-none text-xs font-normal text-muted-foreground tabular-nums">{{ resumen() }}</span>
          }
          <fin-icon
            name="chevronDown"
            class="flex-none text-muted-foreground transition-transform group-open:rotate-180 [--icon-size:18px]"
          />
        </summary>
        <div class="grid gap-3 px-3 pt-1 pb-3"><ng-container *ngTemplateOutlet="contenido" /></div>
      </details>
    } @else {
      <ng-container *ngTemplateOutlet="contenido" />
    }
  `,
  host: { style: 'display: contents' },
})
export class SeccionDelPlanComponent {
  readonly titulo = input.required<string>();
  readonly guia = input('');
  readonly resumen = input('');
  readonly plegable = input(false);
  readonly abierta = input(false);
  readonly spartan = input(false);
  readonly compacta = input(false);
  protected readonly contenidoId = 'seccion-del-plan-' + ++secuencia;
  protected readonly expandida = linkedSignal(() => this.abierta());
}
