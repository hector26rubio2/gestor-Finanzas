import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { ApiAdminRole } from '@core/api';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiSelectComponent } from '@ui/select';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';
import { PermissionSectionsComponent } from '@pages/admin/componentes/permission-picker/permission-sections';
import { RoleSheetFachada } from './role-sheet.fachada';

@Component({
  selector: 'app-role-sheet',
  imports: [
    IconComponent,
    FormsModule,
    NgTemplateOutlet,
    HlmButton,
    HlmInput,
    HlmLabel,
    HlmTextarea,
    AdminFilaInterruptorComponent,
    PermissionSectionsComponent,
    SheetPanelComponent,
    UiSelectComponent,
  ],
  providers: [RoleSheetFachada],
  styles: ['@media (max-height: 800px) { .descripcion-rol-en-linea { field-sizing: fixed; height: 2.25rem; } }'],
  host: { '[class]': "inline() ? 'flex min-h-0 min-w-0 flex-1' : 'contents'" },
  template: `
    @if (inline()) {
      <section
        class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card"
        data-slot="editor-rol-en-linea"
        aria-labelledby="editor-rol-titulo"
        (keydown.escape)="cerrarConEscape($event)"
      >
        <header
          class="flex shrink-0 items-start justify-between gap-2 border-b border-border px-4 py-3 [@media(max-height:800px)]:py-1.5"
        >
          <div class="min-w-0">
            <h3 #tituloInline id="editor-rol-titulo" tabindex="-1" class="text-sm font-semibold">
              {{ f.i18n.t('admin.roles.drawer.editTitle') }} · {{ f.role()?.name }}
            </h3>
            <p class="text-xs text-muted-foreground [@media(max-height:800px)]:hidden">
              {{ f.i18n.t('admin.roles.drawer.subtitle') }}
            </p>
          </div>
          <button
            hlmBtn
            size="icon"
            variant="ghost"
            type="button"
            class="[@media(max-height:800px)]:size-8"
            data-slot="cerrar-editor-rol"
            [attr.aria-label]="f.i18n.t('admin.common.close')"
            (click)="cerrar()"
          >
            <fin-icon name="close" aria-hidden="true" />
          </button>
        </header>
        <ng-container *ngTemplateOutlet="campos; context: { $implicit: true }" />
        <footer
          class="flex shrink-0 justify-end border-t border-border px-4 py-3 [@media(max-height:800px)]:py-0.5 [@media(max-height:800px)]:[&_button]:min-h-9"
        >
          <ng-container *ngTemplateOutlet="acciones" />
        </footer>
      </section>
    } @else {
      <fin-sheet-panel
        [wide]="true"
        [open]="f.open()"
        [title]="f.role() ? f.i18n.t('admin.roles.drawer.editTitle') : f.i18n.t('admin.roles.actions.create')"
        [subtitle]="f.i18n.t('admin.roles.drawer.subtitle')"
        [footer]="true"
        (closed)="cerrar()"
      >
        <ng-container *ngTemplateOutlet="campos; context: { $implicit: false }" />
        <div sheetFooter class="flex w-full min-[600px]:w-auto"><ng-container *ngTemplateOutlet="acciones" /></div>
      </fin-sheet-panel>
    }
    <ng-template #campos let-enLinea>
      <div class="flex min-w-0 flex-col divide-y divide-border" [class]="enLinea ? 'min-h-0 flex-1 px-4' : ''">
        <section
          data-slot="seccion"
          class="min-w-0 shrink-0"
          [class]="
            enLinea
              ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3 py-2 [@media(max-height:800px)]:py-1.5'
              : 'flex flex-col gap-4 pb-5'
          "
        >
          <label hlmLabel class="flex flex-col items-start gap-1.5">
            {{ f.i18n.t('admin.roles.drawer.nameLabel') }}
            <input
              hlmInput
              class="min-h-11 w-full [@media(max-height:800px)]:min-h-9"
              [readonly]="!!f.role()?.localPermissionsOnly && !!f.role()?.isSystem"
              [disabled]="f.saving()"
              [ngModel]="f.name()"
              (ngModelChange)="f.name.set($event)"
            />
          </label>
          <label hlmLabel class="flex flex-col items-start gap-1.5">
            {{ f.i18n.t('admin.roles.drawer.descriptionLabel') }}
            <textarea
              hlmTextarea
              [rows]="enLinea ? 1 : 2"
              [class.descripcion-rol-en-linea]="enLinea"
              class="w-full resize-y [@media(max-height:800px)]:min-h-9!"
              [disabled]="f.saving()"
              [ngModel]="f.description()"
              (ngModelChange)="f.description.set($event)"
            ></textarea>
          </label>
          @if (!f.role()) {
            <label hlmLabel class="flex flex-col items-start gap-1.5">
              {{ f.i18n.t('admin.roles.drawer.organizationLabel') }}
              <fin-select
                class="w-full"
                [disabled]="f.saving()"
                [ngModel]="f.organizationId()"
                (ngModelChange)="f.organizationId.set($event)"
                [options]="f.organizationOptions()"
                [ariaLabel]="f.i18n.t('admin.roles.drawer.organizationAriaLabel')"
              />
            </label>
          }
        </section>
        @if (!enLinea && f.role(); as current) {
          <section data-slot="estado-movil" class="flex flex-col gap-2 py-5 min-[600px]:hidden">
            @if (f.puedeEditar() && !current.localPermissionsOnly) {
              <app-admin-fila-interruptor
                [label]="f.i18n.t('admin.roles.column.active')"
                [checked]="f.isRoleActive(current)"
                (toggled)="f.setRoleActive(current, $event)"
              />
            }
            @if (f.puedeEliminar() && !current.isSystem && !current.localPermissionsOnly) {
              <button
                hlmBtn
                variant="outline"
                type="button"
                class="min-h-11 border-destructive text-destructive"
                (click)="deleteRequested.emit(current)"
              >
                <fin-icon name="trash" /> {{ f.i18n.t('admin.roles.deleteAriaLabel') }}
              </button>
            }
          </section>
        }
        <section
          data-slot="seccion"
          class="flex min-w-0 flex-col"
          [class]="
            enLinea
              ? 'min-h-0 flex-1 gap-2 pt-3 [@media(max-height:800px)]:gap-1 [@media(max-height:800px)]:pt-1'
              : 'gap-3 pt-5'
          "
        >
          <div class="flex items-start justify-between gap-3">
            <h3 class="text-sm font-semibold">{{ f.i18n.t('admin.roles.drawer.permissionsTitle') }}</h3>
            <span class="text-sm font-semibold text-muted-foreground tabular-nums">{{ f.cantidadVisible() }}</span>
          </div>
          <p class="pb-1 text-xs text-muted-foreground">
            {{
              f.i18n.t(f.role()?.localPermissionsOnly ? 'admin.roles.localPermissionsOnly' : 'admin.roles.ultra.impact')
            }}
          </p>
          @if (!f.permissions().length) {
            <p class="text-xs text-warning">{{ f.i18n.t('admin.roles.noPermissionsNote') }}</p>
          }
          <div
            data-slot="editor-rol-permisos"
            [class]="
              enLinea
                ? 'min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain pr-1 pb-1 [@media(max-height:800px)]:pb-0'
                : ''
            "
          >
            <app-permission-sections
              [groups]="f.groups()"
              [checked]="f.isChecked"
              [changed]="f.cambioPermiso"
              [disabled]="f.saving() || !f.edicionPermitida()"
              [borrador]="f.role()?.id ?? (f.creating() ? 'nuevo' : null)"
              [organizationId]="f.organizationId()"
              [showLevel]="true"
              [colapsables]="true"
              [superpuestos]="enLinea"
              (toggled)="f.toggle($event)"
              (accesoRetirado)="f.retirarPermisos($event)"
            />
          </div>
        </section>
      </div>
    </ng-template>
    <ng-template #acciones>
      <div class="flex w-full flex-wrap items-center gap-2 min-[600px]:w-auto">
        <span role="status" class="text-sm font-medium" [class.text-warning]="f.guardado() === 'different'">
          @switch (f.guardado()) {
            @case ('changed') {
              {{ f.i18n.t('admin.toast.roleSaved') }}
            }
            @case ('unchanged') {
              {{ f.i18n.t('admin.toast.roleUnchanged') }}
            }
            @case ('different') {
              {{ f.i18n.t('admin.toast.rolePermissionsDifferent') }}
            }
          }
        </span>
        <button hlmBtn variant="outline" class="min-h-11 max-[599.98px]:flex-1" (click)="cerrar()">
          <fin-icon name="close" /> {{ f.i18n.t('admin.common.cancel') }}
        </button>
        <button
          hlmBtn
          class="min-h-11 max-[599.98px]:flex-1"
          [disabled]="f.saving() || !f.edicionPermitida() || !f.cambiosPendientes()"
          (click)="guardar()"
        >
          <fin-icon name="check" /> {{ f.i18n.t('admin.roles.drawer.save') }}
        </button>
      </div>
    </ng-template>
  `,
})
export class RoleSheetComponent {
  readonly f = inject(RoleSheetFachada);
  readonly role = input<ApiAdminRole | null>(null);
  readonly creating = input(false);
  readonly inline = input(false);
  readonly closed = output<void>();
  readonly deleteRequested = output<ApiAdminRole>();
  private readonly tituloInline = viewChild<ElementRef<HTMLElement>>('tituloInline');

  constructor() {
    effect(() => this.f.abrir(this.role(), this.creating()));
    const documento = inject(DOCUMENT);
    const destruir = inject(DestroyRef);
    let origen: Element | null = null;
    afterNextRender(() => {
      const titulo = this.tituloInline()?.nativeElement;
      if (!titulo) return;
      origen = documento.activeElement;
      titulo.focus({ preventScroll: true });
    });
    destruir.onDestroy(() => {
      if (origen instanceof HTMLElement && origen.isConnected) origen.focus({ preventScroll: true });
    });
  }

  cerrarConEscape(evento: Event): void {
    if (evento.defaultPrevented) return;
    evento.preventDefault();
    evento.stopPropagation();
    const disparador = (evento.currentTarget as HTMLElement | null)?.querySelector<HTMLButtonElement>(
      '[data-slot="plegar-permisos"][aria-expanded="true"]',
    );
    if (disparador) {
      disparador.click();
      disparador.focus({ preventScroll: true });
      return;
    }
    this.cerrar();
  }

  cerrar(): void {
    this.closed.emit();
  }

  async guardar(): Promise<void> {
    if ((await this.f.guardar()) && this.creating()) this.cerrar();
  }
}
