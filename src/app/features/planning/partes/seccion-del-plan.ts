import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { IconComponent } from '@ui/icon';

@Component({
  selector: 'fin-seccion-del-plan',
  imports: [IconComponent, NgTemplateOutlet],
  template: `
    <ng-template #contenido><ng-content /></ng-template>
    @if (plegable()) {
      <details class="group rounded-card bg-background" [open]="abierta()" data-slot="seccion-plegable">
        <summary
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
        <div class="grid gap-3 px-3 pt-1 pb-3">
          <ng-container *ngTemplateOutlet="contenido" />
        </div>
      </details>
    } @else {
      <ng-container *ngTemplateOutlet="contenido" />
    }
  `,
  host: { style: 'display: contents' },
})
export class SeccionDelPlanComponent {
  readonly titulo = input.required<string>();
  readonly resumen = input('');
  readonly plegable = input(false);
  readonly abierta = input(false);
}
