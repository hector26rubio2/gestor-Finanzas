import { Component, computed, inject, input, output } from '@angular/core';
import { IconComponent, type IconName } from '@ui/icon';
import { PreferencesFachada, Seccion } from '../../preferences.fachada';

const ICONO_MOVIL: Readonly<Record<string, IconName>> = {
  appearance: 'paintbrush',
  studio: 'ruler',
  data: 'database',
  tutorial: 'graduationCap',
};

@Component({
  selector: 'app-lista-de-secciones',
  imports: [IconComponent],
  host: {
    class: 'block min-w-0',
    '[class.min-h-0]': 'llena()',
    '[class.flex-1]': 'llena()',
    'data-slot': 'lista-de-secciones',
  },
  template: `
    <nav
      class="block"
      [class.h-full]="llena() && !horizontal()"
      [attr.aria-label]="etiqueta() || fachada.i18n.t('preferences.sections.ariaLabel')"
      data-tour="preferencias-secciones"
    >
      <ul
        class="overflow-hidden rounded-2xl bg-card"
        [class]="
          horizontal()
            ? 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.4rem),1fr))] items-stretch gap-1 rounded-xl border border-border p-1'
            : movil()
              ? 'shadow-card'
              : 'border border-border'
        "
        [class.flex]="llena() && !horizontal()"
        [class.h-full]="llena() && !horizontal()"
        [class.flex-col]="llena() && !horizontal()"
      >
        @for (item of visibles(); track item.id) {
          <li
            [class]="horizontal() ? 'flex' : 'border-b border-border last:border-b-0'"
            [class.flex-1]="llena() && !horizontal()"
            [class.flex]="llena() && !horizontal()"
          >
            <button
              type="button"
              class="flex min-h-14 w-full flex-1 items-center gap-3 px-4 text-start font-semibold hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current data-[activa=true]:bg-accent data-[activa=true]:text-foreground data-[activa=true]:underline data-[activa=true]:underline-offset-4"
              [class]="horizontal() ? 'min-h-10! gap-1.5! rounded-lg px-2.5! text-sm' : ''"
              [attr.data-activa]="marcarActiva() && fachada.seccion() === item.id"
              [attr.aria-current]="marcarActiva() && fachada.seccion() === item.id ? 'page' : null"
              (click)="elegida.emit($any(item.id))"
            >
              <span
                class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary"
                [class]="horizontal() ? 'size-6! rounded-md' : ''"
              >
                @if (movil() && iconoPropio(item.id); as propio) {
                  <fin-icon [name]="propio" class="[--icon-size:20px]" />
                } @else {
                  <fin-icon [name]="item.icon" />
                }
              </span>
              <span class="min-w-0 flex-1 whitespace-normal [overflow-wrap:anywhere]">{{
                fachada.i18n.t(item.label)
              }}</span>
              @if (conChevron()) {
                <fin-icon name="next" class="text-muted-foreground" />
              }
            </button>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class ListaDeSeccionesComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly movil = input(false);
  readonly marcarActiva = input(false);
  readonly conChevron = input(true);
  readonly llena = input(false);
  readonly horizontal = input(false);
  readonly ocultas = input<readonly Seccion[]>([]);
  readonly solo = input<readonly Seccion[] | null>(null);
  readonly etiqueta = input('');
  readonly elegida = output<Seccion>();
  protected readonly visibles = computed(() =>
    this.fachada
      .secciones()
      .filter(
        (item) => !this.ocultas().includes(item.id as Seccion) && (this.solo()?.includes(item.id as Seccion) ?? true),
      ),
  );

  protected iconoPropio(id: string): IconName | null {
    return ICONO_MOVIL[id] ?? null;
  }
}
