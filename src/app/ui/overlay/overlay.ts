import { NgTemplateOutlet } from '@angular/common';
import { HlmScrollAreaImports } from '@spartan-ng/helm/scroll-area';
import { NgScrollbar } from 'ngx-scrollbar';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { anchoAlArrastrar, limitarAncho } from './ancho-del-panel';

const ANCHO_MINIMO = 576;
const ANCHO_MINIMO_AMPLIO = 768;
const CLAVE_DE_ANCHOS = 'fin.panel.anchos';

type Anchos = Partial<Record<'normal' | 'amplio', number>>;

function leerAnchos(): Anchos {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_DE_ANCHOS) ?? '{}') as Anchos;
    return typeof guardado === 'object' && guardado ? guardado : {};
  } catch {
    return {};
  }
}

function sinClave(anchos: Anchos, clave: keyof Anchos): Anchos {
  const copia = { ...anchos };
  delete copia[clave];
  return copia;
}

function guardarAnchos(anchos: Anchos): void {
  try {
    localStorage.setItem(CLAVE_DE_ANCHOS, JSON.stringify(anchos));
  } catch {
    return;
  }
}
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon/icon';
import { Pantalla, esEscritorio } from '@ui/pantalla';

@Component({
  selector: 'fin-overlay',
  imports: [
    NgTemplateOutlet,
    NgScrollbar,
    HlmScrollAreaImports,
    HlmButton,
    HlmDialogImports,
    HlmSheetImports,
    IconComponent,
  ],
  template: `
    <ng-template #body><ng-content /></ng-template>
    <ng-template #pestanasDelFormulario><ng-content select="[finPestanas]" /></ng-template>
    @if (superficie() === 'dialogo') {
      <hlm-dialog [autoFocus]="focoInicial()" state="open" (stateChanged)="onStateChanged($event)">
        <hlm-dialog-content
          *hlmDialogPortal="let ctx"
          [showCloseButton]="false"
          data-superficie="dialogo"
          [style.width]="anchoDelDialogo()"
          class="finance-form-dialog flex bg-card max-h-[calc(100dvh-2rem)] w-[min(48rem,calc(100vw-2rem))] max-w-none flex-col gap-0 p-0 sm:max-w-none"
        >
          <header class="flex shrink-0 items-center justify-between gap-4 border-b border-border px-6 py-5">
            <h2 hlmDialogTitle class="text-lg font-semibold">{{ title() }}</h2>
            <button hlmBtn variant="ghost" size="icon-sm" hlmDialogClose [attr.aria-label]="i18n.t('overlay.close')">
              <fin-icon name="close" />
            </button>
          </header>
          <ng-container [ngTemplateOutlet]="pestanasDelFormulario" />
          <ng-scrollbar hlm orientation="vertical" class="min-h-0 flex-1"
            ><div data-form-body class="p-6"><ng-container [ngTemplateOutlet]="body" /></div
          ></ng-scrollbar>
        </hlm-dialog-content>
      </hlm-dialog>
    } @else if (superficie() === 'hoja') {
      <hlm-sheet [autoFocus]="focoInicial()" [side]="ladoDeHoja()" state="open" (stateChanged)="onStateChanged($event)">
        <hlm-sheet-content
          *hlmSheetPortal="let ctx"
          [showCloseButton]="false"
          data-superficie="hoja"
          [style.width]="ladoDeHoja() === 'right' ? anchoDeHoja() : null"
          [style.height]="hojaAjustadaAlContenido() ? 'fit-content' : ladoDeHoja() === 'bottom' ? altoDeHoja() : null"
          [style.max-height]="hojaAjustadaAlContenido() ? (ladoDeHoja() === 'bottom' ? altoDeHoja() : '100dvh') : null"
          [style.margin-block]="hojaAjustadaAlContenido() && ladoDeHoja() === 'right' ? 'auto' : null"
          class="w-full gap-0 p-0 data-[side=bottom]:rounded-t-card data-[side=right]:sm:max-w-none"
        >
          <header class="flex shrink-0 items-center justify-between gap-4 border-b border-border px-6 py-4">
            <h2 hlmSheetTitle class="text-lg font-semibold">{{ title() }}</h2>
            <button
              hlmBtn
              variant="ghost"
              size="icon-sm"
              class="tactil:size-11"
              hlmSheetClose
              [attr.aria-label]="i18n.t('overlay.close')"
            >
              <fin-icon name="close" />
            </button>
          </header>
          <ng-container [ngTemplateOutlet]="pestanasDelFormulario" />
          <div
            data-slot="cuerpo-de-hoja"
            class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-6 pt-6 tactil:[&_[data-slot=select-trigger]]:min-h-11 tactil:[&_button]:min-h-11 tactil:[&_input:not([type=checkbox]):not([type=radio])]:min-h-11"
            [class]="accionesFijasHoja() ? 'pb-6' : 'pb-[calc(6rem+env(safe-area-inset-bottom))]'"
          >
            <ng-container [ngTemplateOutlet]="body" />
          </div>
          @if (accionesFijasHoja()) {
            <div class="shrink-0" data-slot="acciones-fijas-de-hoja">
              <ng-content select="[finHojaAcciones]" />
            </div>
          }
        </hlm-sheet-content>
      </hlm-sheet>
    } @else {
      <hlm-sheet [autoFocus]="focoInicial()" [side]="ladoDeHoja()" state="open" (stateChanged)="onStateChanged($event)">
        <hlm-sheet-content
          *hlmSheetPortal="let ctx"
          [showCloseButton]="false"
          data-superficie="inspector"
          [class]="
            esInspectorCompactoEnTableta()
              ? 'data-[side=right]:sm:max-w-none data-[side=right]:inset-y-2 data-[side=right]:rounded-s-card [&_header]:px-4 [&_header]:py-3 [&_[data-form-body]]:px-4 [&_[data-form-body]]:pt-4'
              : ancho()
                ? 'data-[side=right]:sm:max-w-none'
                : wide()
                  ? 'data-[side=right]:sm:max-w-3xl'
                  : 'data-[side=right]:sm:max-w-xl'
          "
          [attr.data-compacto-tableta]="esInspectorCompactoEnTableta() ? '' : null"
          [style.width]="anchoDelInspector()"
          [style.height]="
            ladoDeHoja() === 'bottom'
              ? ALTO_DE_HOJA_INFERIOR
              : esInspectorCompactoEnTableta()
                ? 'calc(100dvh - 1rem)'
                : null
          "
          class="finance-inspector w-full gap-0 p-0 data-[side=bottom]:rounded-t-card"
        >
          @if (ladoDeHoja() === 'right' && !esInspectorCompactoEnTableta()) {
            <div
              role="separator"
              tabindex="0"
              aria-orientation="vertical"
              [attr.aria-label]="i18n.t('overlay.resize')"
              [attr.aria-valuemin]="minimo()"
              [attr.aria-valuenow]="ancho() ?? minimo()"
              class="absolute inset-y-0 -left-1 z-10 hidden w-2 cursor-col-resize touch-none pointer-coarse:-left-[22px] pointer-coarse:w-11 pointer-coarse:after:left-[21px] after:absolute after:inset-y-0 after:left-[3px] after:w-0.5 after:rounded-full after:bg-transparent after:transition-colors hover:after:bg-primary/60 focus-visible:outline-none focus-visible:after:bg-primary sm:block"
              (pointerdown)="empezarArrastre($event)"
              (pointermove)="arrastrar($event)"
              (pointerup)="terminarArrastre($event)"
              (pointercancel)="terminarArrastre($event)"
              (dblclick)="restablecerAncho()"
              (keydown.arrowleft)="$event.preventDefault(); moverAncho(PASO_DE_TECLADO)"
              (keydown.arrowright)="$event.preventDefault(); moverAncho(-PASO_DE_TECLADO)"
            ></div>
          }
          <header class="flex shrink-0 items-center justify-between gap-4 border-b border-border px-6 py-5">
            <h2 hlmSheetTitle class="text-lg font-semibold">{{ title() }}</h2>
            <button
              hlmBtn
              variant="ghost"
              size="icon-sm"
              class="tactil:size-11"
              hlmSheetClose
              [attr.aria-label]="i18n.t('overlay.close')"
            >
              <fin-icon name="close" />
            </button>
          </header>
          <ng-scrollbar hlm orientation="vertical" class="min-h-0 flex-1"
            ><div
              data-form-body
              class="p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-[599.98px]:flex max-[599.98px]:min-h-[calc(90dvh-6.5rem)] max-[599.98px]:flex-col"
            >
              <ng-container [ngTemplateOutlet]="body" /></div
          ></ng-scrollbar>
        </hlm-sheet-content>
      </hlm-sheet>
    }
  `,
})
export class OverlayComponent {
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  protected readonly ANCHO_DE_HOJA = 'min(480px, 92vw)';
  protected readonly ANCHO_DE_PANEL = 'min(520px, 92vw)';
  protected readonly ALTO_DE_HOJA_INFERIOR = '90dvh';
  readonly focoInicial = input<string>('first-tabbable');
  readonly title = input(this.i18n.t('overlay.defaultTitle'));
  readonly mode = input<'modal' | 'formulario' | 'inspector'>('inspector');
  readonly wide = input(false);
  readonly inspectorTabletaCompacto = input(false);
  protected readonly esInspectorCompactoEnTableta = computed(
    () => this.inspectorTabletaCompacto() && this.pantalla.dispositivo() === 'tableta',
  );
  protected readonly anchoDelInspector = computed(() => {
    if (this.ladoDeHoja() !== 'right') return null;
    if (this.esInspectorCompactoEnTableta()) {
      return this.pantalla.orientacion() === 'vertical' ? 'min(23rem, 48vw)' : 'min(26rem, 42vw)';
    }
    const anchoGuardado = this.ancho();
    return anchoGuardado === null ? null : anchoGuardado + 'px';
  });
  readonly anchoDialogoRem = input<number>();
  protected readonly anchoDelDialogo = computed(() => {
    const ancho = this.anchoDialogoRem();
    if (ancho) return `min(${ancho}rem, calc(100vw - 2rem))`;
    return this.variante() === 'dialogo-ancho' ? 'min(62rem, calc(100vw - 3rem))' : null;
  });

  readonly variante = input<'predeterminada' | 'dialogo-ancho' | 'panel-ancho'>('predeterminada');
  readonly anchoHojaRem = input<number>();
  readonly accionesFijasHoja = input(false);
  readonly ladoHoja = input<'right' | 'bottom'>();
  readonly altoHojaInferiorVh = input<number>();
  readonly hojaAjustadaAlContenido = input(false);
  protected readonly altoDeHoja = computed(() => {
    const alto = this.altoHojaInferiorVh();
    return alto ? alto + 'dvh' : this.ALTO_DE_HOJA_INFERIOR;
  });
  protected readonly anchoDeHoja = computed(() => {
    const ancho = this.anchoHojaRem();
    if (ancho) return `min(${ancho}rem, 72vw)`;
    return this.variante() === 'panel-ancho' ? this.ANCHO_DE_PANEL : this.ANCHO_DE_HOJA;
  });
  readonly closed = output<void>();
  protected readonly superficie = computed<'dialogo' | 'hoja' | 'inspector'>(() => {
    if (this.mode() === 'inspector') return 'inspector';
    if (this.variante() === 'dialogo-ancho') return 'dialogo';
    if (this.variante() === 'panel-ancho') return 'hoja';
    return this.mode() === 'formulario' && !esEscritorio(this.pantalla.tamano()) ? 'hoja' : 'dialogo';
  });
  protected readonly ladoDeHoja = computed<'right' | 'bottom'>(
    () => this.ladoHoja() ?? (this.pantalla.tamano() === 'compacto' ? 'bottom' : 'right'),
  );
  private emittedClose = false;

  protected readonly PASO_DE_TECLADO = 32;
  protected readonly minimo = computed(() => (this.wide() ? ANCHO_MINIMO_AMPLIO : ANCHO_MINIMO));
  private readonly anchosGuardados = signal(leerAnchos());
  protected readonly ancho = computed(() => this.anchosGuardados()[this.claveDeAncho()] ?? null);
  private readonly claveDeAncho = computed(() => (this.wide() ? 'amplio' : 'normal'));
  private arrastrando = false;

  protected empezarArrastre(evento: PointerEvent): void {
    this.arrastrando = true;
    (evento.target as HTMLElement).setPointerCapture?.(evento.pointerId);
  }

  protected arrastrar(evento: PointerEvent): void {
    if (this.arrastrando) this.fijarAncho(anchoAlArrastrar(window.innerWidth, evento.clientX, this.minimo()), false);
  }

  protected terminarArrastre(evento: PointerEvent): void {
    if (!this.arrastrando) return;
    this.arrastrando = false;
    (evento.target as HTMLElement).releasePointerCapture?.(evento.pointerId);
    guardarAnchos(this.anchosGuardados());
  }

  protected moverAncho(delta: number): void {
    this.fijarAncho(limitarAncho((this.ancho() ?? this.minimo()) + delta, this.minimo(), window.innerWidth), true);
  }

  protected restablecerAncho(): void {
    this.anchosGuardados.update((anchos) => sinClave(anchos, this.claveDeAncho()));
    guardarAnchos(this.anchosGuardados());
  }

  private fijarAncho(ancho: number, guardar: boolean): void {
    const clave = this.claveDeAncho();
    this.anchosGuardados.update((anchos) =>
      ancho <= this.minimo() ? sinClave(anchos, clave) : { ...anchos, [clave]: ancho },
    );
    if (guardar) guardarAnchos(this.anchosGuardados());
  }

  protected onStateChanged(state: 'open' | 'closed'): void {
    if (state !== 'closed' || this.emittedClose) return;
    this.emittedClose = true;
    this.closed.emit();
  }
}
