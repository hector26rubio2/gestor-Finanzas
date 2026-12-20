import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { CAPABILITIES, FEATURES } from '@core/state/store';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { IconComponent } from '@ui/icon';
import { OverlayComponent } from '@ui/overlay';
import { guiasDisponibles, type Guia } from './catalogo-de-guias';
import { SelectorDeIdiomaComponent } from './selector-de-idioma';
import { TutorialService } from './tutorial.service';

interface GrupoDeGuias {
  categoria: string;
  guias: Guia[];
}

export function agruparGuias(guias: readonly Guia[], busqueda: string): GrupoDeGuias[] {
  const texto = busqueda.trim().toLocaleLowerCase();
  const grupos = new Map<string, Guia[]>();
  for (const guia of guias) {
    const coincide = !texto || `${guia.titulo} ${guia.resumen} ${guia.categoria}`.toLocaleLowerCase().includes(texto);
    if (coincide) grupos.set(guia.categoria, [...(grupos.get(guia.categoria) ?? []), guia]);
  }
  return [...grupos].map(([categoria, lista]) => ({ categoria, guias: lista }));
}

@Component({
  selector: 'fin-centro-de-tutoriales',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    HlmButton,
    HlmInput,
    IconComponent,
    OverlayComponent,
    SelectorDeIdiomaComponent,
  ],
  template: `
    @if (amplio() && integrado()) {
      <div
        class="grid h-full min-h-0 min-w-0 items-start gap-5 xl:grid-cols-[minmax(20rem,1fr)_minmax(20rem,1.2fr)] xl:grid-rows-[minmax(0,1fr)] [@media(max-height:599px)]:h-auto [@media(max-height:599px)]:grid-rows-none"
        data-testid="catalogo-de-tutoriales"
      >
        <section
          class="grid h-full min-h-0 min-w-0 grid-rows-[auto_auto_auto_minmax(0,1fr)] gap-3 [@media(max-height:599px)]:h-auto [@media(max-height:599px)]:grid-rows-none"
          [attr.aria-label]="i18n.t('tutorial.center.title')"
        >
          <div>
            <h3 class="text-sm font-semibold">{{ i18n.t('tutorial.center.title') }}</h3>
            <p class="text-sm text-muted-foreground">{{ i18n.t('tutorial.center.description') }}</p>
          </div>
          <label class="grid gap-1.5 text-sm font-semibold">
            {{ i18n.t('tutorial.center.search') }}
            <input
              #buscarAmpliado
              hlmInput
              type="search"
              name="buscarTutorial"
              data-testid="buscar-guia"
              [placeholder]="i18n.t('tutorial.center.searchPlaceholder')"
              [ngModel]="busqueda()"
              (ngModelChange)="busqueda.set($event)"
            />
          </label>
          <p class="text-xs text-muted-foreground" role="status">
            {{ i18n.t('tutorial.center.progress', { done: hechas(), total: guias().length }) }}
          </p>
          <div
            class="grid min-h-0 min-w-0 content-start gap-4 overflow-y-auto overscroll-y-contain rounded-lg p-1 focus-visible:outline-2 focus-visible:outline-ring [@media(max-height:599px)]:overflow-visible"
            data-testid="lista-amplia-de-tutoriales"
            role="region"
            [attr.aria-label]="i18n.t('tutorial.center.title')"
            tabindex="0"
          >
            @for (grupo of grupos(); track grupo.categoria) {
              <section class="grid gap-2" [attr.aria-label]="grupo.categoria">
                <h3 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {{ grupo.categoria }}
                </h3>
                <ul class="grid gap-2">
                  @for (guia of grupo.guias; track guia.id) {
                    <li class="min-w-0" [attr.data-guia]="guia.id">
                      <button
                        type="button"
                        class="grid min-h-11 w-full min-w-0 gap-1 rounded-lg border border-border bg-card p-3 text-start hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-accent"
                        [attr.aria-pressed]="guiaVisible()?.id === guia.id"
                        (click)="seleccion.set(guia.id)"
                      >
                        <span class="text-sm font-semibold wrap-break-word">{{ guia.titulo }}</span>
                        <small class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          {{ i18n.t('tutorial.center.steps', { count: guia.pasos.length }) }}
                          @if (completada(guia.id)) {
                            <span class="inline-flex items-center gap-1 text-primary" data-testid="guia-completada">
                              <fin-icon name="check" /> {{ i18n.t('tutorial.center.done') }}
                            </span>
                          }
                        </small>
                      </button>
                    </li>
                  }
                </ul>
              </section>
            } @empty {
              <p class="text-sm text-muted-foreground" role="status">{{ i18n.t('tutorial.center.empty') }}</p>
            }
          </div>
        </section>
        <div
          class="grid h-full min-h-0 min-w-0 content-start gap-4 [@media(max-height:599px)]:h-auto [@media(max-height:599px)]:grid-rows-none"
          [class]="guiaVisible() ? 'grid-rows-[minmax(0,auto)_auto]' : ''"
        >
          @if (guiaVisible(); as guia) {
            <section
              class="grid min-h-0 min-w-0 grid-rows-[auto_auto_minmax(0,1fr)] content-start gap-4 rounded-xl border border-border bg-card p-4 [@media(max-height:599px)]:grid-rows-none"
              data-testid="detalle-amplio-de-tutorial"
              aria-labelledby="tutorial-titulo-seleccionado"
            >
              <header class="grid gap-1.5">
                <h3
                  id="tutorial-titulo-seleccionado"
                  class="text-base font-semibold wrap-break-word"
                  aria-live="polite"
                >
                  {{ guia.titulo }}
                </h3>
                <p class="text-sm text-muted-foreground">{{ guia.resumen }}</p>
              </header>
              <button hlmBtn class="justify-self-start" type="button" (click)="empezar(guia.id)">
                <fin-icon name="play" /> {{ i18n.t('tutorial.center.start') }}
              </button>
              <section
                class="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2 [@media(max-height:599px)]:grid-rows-none"
              >
                <h4 id="tutorial-pasos-seleccionados" class="text-sm font-medium">
                  {{ i18n.t('tutorial.center.steps', { count: guia.pasos.length }) }}
                </h4>
                <div
                  class="min-h-0 overflow-y-auto overscroll-y-contain rounded-sm px-1 focus-visible:outline-2 focus-visible:outline-ring [@media(max-height:599px)]:overflow-visible"
                  data-testid="pasos-amplios-de-tutorial"
                  role="region"
                  aria-labelledby="tutorial-pasos-seleccionados"
                  tabindex="0"
                >
                  <ol class="ms-5 list-decimal space-y-1.5 text-sm text-muted-foreground">
                    @for (paso of guia.pasos; track $index) {
                      <li>{{ paso.titulo }}</li>
                    }
                  </ol>
                </div>
              </section>
            </section>
          }
          <section
            class="grid min-w-0 content-start gap-2 rounded-xl border border-border bg-card p-4"
            [attr.aria-label]="i18n.t('tutorial.center.language')"
            data-testid="idioma-del-catalogo-amplio"
          >
            <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h3 class="text-sm font-semibold">{{ i18n.t('tutorial.center.language') }}</h3>
              <fin-selector-de-idioma />
            </div>
            <small class="text-xs text-muted-foreground">{{ i18n.t('tutorial.center.languageHint') }}</small>
          </section>
        </div>
      </div>
    } @else if (integrado()) {
      <ng-container [ngTemplateOutlet]="catalogo" />
    } @else {
      <fin-overlay [title]="i18n.t('tutorial.center.title')" mode="inspector" (closed)="tutorial.cerrarCentro()">
        <ng-container [ngTemplateOutlet]="catalogo" />
      </fin-overlay>
    }
    <ng-template #catalogo>
      <div
        class="grid min-w-0 gap-5"
        [attr.data-testid]="integrado() ? 'catalogo-de-tutoriales' : 'centro-de-tutoriales'"
      >
        <p class="text-sm text-muted-foreground">{{ i18n.t('tutorial.center.description') }}</p>
        <section class="grid gap-2" [attr.aria-label]="i18n.t('tutorial.center.language')">
          <h3 class="text-sm font-semibold">{{ i18n.t('tutorial.center.language') }}</h3>
          <fin-selector-de-idioma />
          <small class="text-xs text-muted-foreground">{{ i18n.t('tutorial.center.languageHint') }}</small>
        </section>
        <label class="grid gap-1.5 text-sm font-semibold">
          {{ i18n.t('tutorial.center.search') }}
          <input
            hlmInput
            type="search"
            name="buscarTutorial"
            [attr.data-testid]="integrado() ? 'buscar-guia' : 'buscar-tutorial'"
            [placeholder]="i18n.t('tutorial.center.searchPlaceholder')"
            [ngModel]="busqueda()"
            (ngModelChange)="busqueda.set($event)"
          />
        </label>
        <p class="text-xs text-muted-foreground" role="status">
          {{ i18n.t('tutorial.center.progress', { done: hechas(), total: guias().length }) }}
        </p>
        @for (grupo of grupos(); track grupo.categoria) {
          <section class="grid gap-2" [attr.aria-label]="grupo.categoria">
            <h3 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{{ grupo.categoria }}</h3>
            @for (guia of grupo.guias; track guia.id) {
              <article
                class="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-card p-3"
                [attr.data-guia]="guia.id"
              >
                <div class="grid min-w-0 gap-0.5">
                  <strong class="text-sm">{{ guia.titulo }}</strong>
                  <span class="text-xs text-muted-foreground">{{ guia.resumen }}</span>
                  <small class="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {{ i18n.t('tutorial.center.steps', { count: guia.pasos.length }) }}
                    @if (completada(guia.id)) {
                      <span class="inline-flex items-center gap-1 text-primary" data-testid="guia-completada">
                        <fin-icon name="check" /> {{ i18n.t('tutorial.center.done') }}
                      </span>
                    }
                  </small>
                </div>
                <button hlmBtn size="sm" type="button" (click)="empezar(guia.id)">
                  <fin-icon name="play" /> {{ i18n.t('tutorial.center.start') }}
                </button>
              </article>
            }
          </section>
        } @empty {
          <p class="text-sm text-muted-foreground" role="status">{{ i18n.t('tutorial.center.empty') }}</p>
        }
      </div>
    </ng-template>
  `,
})
export class CentroDeTutorialesComponent {
  readonly i18n = inject(I18nService);
  readonly tutorial = inject(TutorialService);
  private readonly caps = inject(CAPABILITIES);
  private readonly features = inject(FEATURES);
  readonly integrado = input(false);
  readonly amplio = input(false);
  protected readonly seleccion = signal('');
  private readonly buscarAmpliado = viewChild<ElementRef<HTMLInputElement>>('buscarAmpliado');

  enfocarBusqueda(): void {
    this.buscarAmpliado()?.nativeElement.focus();
  }
  readonly busqueda = signal('');

  readonly guias = computed(() =>
    guiasDisponibles({
      t: (clave) => this.i18n.t(clave),
      puede: (permiso) => this.caps.allows(permiso),
      activa: (bandera) => this.features.enabled(bandera),
    }),
  );
  readonly grupos = computed(() => agruparGuias(this.guias(), this.busqueda()));
  protected readonly guiaVisible = computed(() => {
    const visibles = this.grupos().flatMap((grupo) => grupo.guias);
    return visibles.find((guia) => guia.id === this.seleccion()) ?? visibles[0];
  });
  readonly hechas = computed(() => this.guias().filter((guia) => this.tutorial.completadas().has(guia.id)).length);

  completada(id: string): boolean {
    return this.tutorial.completadas().has(id);
  }

  empezar(id: string): void {
    if (this.integrado()) {
      void this.tutorial.iniciarGuia(id);
      return;
    }
    this.tutorial.cerrarCentro();
    setTimeout(() => void this.tutorial.iniciarGuia(id), 150);
  }
}
