import { Component, computed, inject, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideDatabase,
  lucideGraduationCap,
  lucidePencilRuler,
  lucidePiggyBank,
  lucideSwatchBook,
} from '@ng-icons/lucide';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada, Seccion } from '../preferences-fachada';

const ICONO_MOVIL: Readonly<Record<string, string>> = {
  appearance: 'lucideSwatchBook',
  studio: 'lucidePencilRuler',
  budgets: 'lucidePiggyBank',
  data: 'lucideDatabase',
  tutorial: 'lucideGraduationCap',
};

@Component({
  selector: 'app-lista-de-secciones',
  imports: [IconComponent, NgIcon],
  providers: [
    provideIcons({ lucideDatabase, lucideGraduationCap, lucidePencilRuler, lucidePiggyBank, lucideSwatchBook }),
  ],
  host: { class: 'block min-w-0', 'data-slot': 'lista-de-secciones' },
  template: `
    <nav [attr.aria-label]="fachada.i18n.t('preferences.sections.ariaLabel')" data-tour="preferencias-secciones">
      <ul class="overflow-hidden rounded-2xl bg-card" [class]="movil() ? 'shadow-card' : 'border border-border'">
        @for (item of visibles(); track item.id) {
          <li class="border-b border-border last:border-b-0">
            <button
              type="button"
              class="flex min-h-14 w-full items-center gap-3 px-4 text-start font-semibold hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[activa=true]:bg-accent data-[activa=true]:text-primary"
              [attr.data-activa]="marcarActiva() && fachada.seccion() === item.id"
              [attr.aria-current]="marcarActiva() && fachada.seccion() === item.id ? 'page' : null"
              (click)="elegida.emit($any(item.id))"
            >
              <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                @if (movil() && iconoPropio(item.id); as propio) {
                  <ng-icon [name]="propio" size="20" />
                } @else {
                  <fin-icon [name]="item.icon" />
                }
              </span>
              <span class="min-w-0 flex-1 truncate">{{ fachada.i18n.t(item.label) }}</span>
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
  readonly ocultas = input<readonly Seccion[]>([]);
  readonly elegida = output<Seccion>();
  protected readonly visibles = computed(() =>
    this.fachada.secciones().filter((item) => !this.ocultas().includes(item.id as Seccion)),
  );

  protected iconoPropio(id: string): string | null {
    return ICONO_MOVIL[id] ?? null;
  }
}
