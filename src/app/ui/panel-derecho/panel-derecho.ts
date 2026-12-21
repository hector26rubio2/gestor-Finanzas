import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent, IconName } from '@ui/icon/icon';

@Component({
  selector: 'fin-panel-derecho',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'complementary',
    'data-slot': 'panel-derecho',
    '[attr.aria-label]': 'etiqueta()',
    '[class]': "mostrarEnEscritorio() ? 'flex gap-3' : 'hidden gap-4'",
    class: 'min-h-0 min-w-0 flex-col self-stretch overflow-y-auto ultra:flex ultra:w-[22rem] ultra:shrink-0',
  },
  template: `<ng-content />`,
})
export class PanelDerechoComponent {
  readonly etiqueta = input.required<string>();
  readonly mostrarEnEscritorio = input(false);
}

@Component({
  selector: 'fin-panel-seccion',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'block min-w-0 rounded-card border border-border bg-card p-4 shadow-card [&_dl]:grid [&_dl]:grid-cols-[minmax(0,auto)_minmax(0,1fr)] [&_dl]:items-baseline [&_dl]:gap-x-3 [&_dl]:gap-y-1.5 [&_dt]:text-xs [&_dt]:font-normal [&_dt]:text-muted-foreground [&_dd]:m-0 [&_dd]:min-w-0 [&_dd]:text-sm [&_dd]:font-medium [&_dd]:text-foreground',
  },
  template: `
    <header class="mb-3 flex items-center justify-between gap-2">
      <h2 class="flex min-w-0 items-center gap-2 text-sm font-bold">
        @if (icono()) {
          <fin-icon [name]="icono()!" class="[--icon-size:18px]" />
        }
        <span class="truncate">{{ titulo() }}</span>
      </h2>
      @if (enlace(); as ruta) {
        <a
          [routerLink]="ruta"
          class="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
          [attr.aria-label]="etiquetaDelEnlace()"
          ><fin-icon name="next" class="[--icon-size:18px]"
        /></a>
      }
    </header>
    <ng-content />
  `,
})
export class PanelSeccionComponent {
  readonly titulo = input.required<string>();
  readonly icono = input<IconName | null>(null);
  readonly enlace = input<string | null>(null);
  readonly etiquetaDelEnlace = input('');
}
