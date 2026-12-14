import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { PermissionCatalogFachada } from './permission-catalog.fachada';

@Component({
  selector: 'app-admin-permission-catalog',
  imports: [FormsModule, HlmButton, HlmInput, HlmTextarea, IconComponent, SheetPanelComponent, AdminPanelComponent],
  providers: [PermissionCatalogFachada],
  template: `
    <app-admin-panel
      [title]="f.i18n.t('admin.permissions.catalog.title')"
      [subtitle]="f.i18n.t('admin.permissions.catalog.subtitle')"
    >
      <div panelActions class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <span class="text-sm text-muted-foreground tabular-nums" aria-live="polite">{{
          f.i18n.t('admin.permissions.catalog.count', { count: f.total() })
        }}</span>
        <button
          hlmBtn
          variant="outline"
          type="button"
          data-slot="abrir-catalogo"
          class="min-h-11 max-[599.98px]:flex-1"
          [attr.aria-expanded]="f.abierto()"
          (click)="f.abierto.set(!f.abierto())"
        >
          <fin-icon [name]="f.abierto() ? 'close' : 'edit'" aria-hidden="true" />
          {{ f.i18n.t(f.abierto() ? 'admin.permissions.catalog.close' : 'admin.permissions.catalog.open') }}
        </button>
      </div>
      @if (f.abierto()) {
        <div class="flex min-w-0 flex-col gap-4 px-4 py-4 sm:px-5">
          <input
            hlmInput
            type="search"
            class="min-h-11 w-full"
            [placeholder]="f.i18n.t('admin.permissions.catalog.search')"
            [attr.aria-label]="f.i18n.t('admin.permissions.catalog.search')"
            [ngModel]="f.filtro()"
            (ngModelChange)="f.filtro.set($event)"
          />
          <div class="flex min-w-0 flex-col gap-6">
            @for (grupo of f.grupos(); track grupo.recurso) {
              <section data-slot="catalogo-seccion" class="flex min-w-0 flex-col gap-1">
                <h3 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {{ f.labels.resource(grupo.recurso) }}
                  <span class="font-normal tabular-nums">· {{ grupo.permisos.length }}</span>
                </h3>
                <ul class="divide-y divide-border">
                  @for (permiso of grupo.permisos; track permiso.code) {
                    <li class="min-w-0">
                      <button
                        type="button"
                        data-slot="catalogo-fila"
                        class="flex min-h-11 w-full min-w-0 items-start gap-3 rounded-md py-2 text-left hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default disabled:hover:bg-transparent"
                        [disabled]="!f.puedeEditar"
                        (click)="f.editar(permiso)"
                      >
                        <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span class="text-sm [overflow-wrap:anywhere]">{{ permiso.description }}</span>
                          <code class="font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">{{
                            permiso.code
                          }}</code>
                        </span>
                        <span class="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{{
                          f.labels.action(permiso)
                        }}</span>
                      </button>
                    </li>
                  }
                </ul>
              </section>
            } @empty {
              <p class="py-6 text-center text-sm text-muted-foreground">
                {{ f.i18n.t('admin.permissions.picker.empty') }}
              </p>
            }
          </div>
        </div>
      }
    </app-admin-panel>
    <fin-sheet-panel
      [open]="!!f.editando()"
      [title]="f.i18n.t('admin.permissions.catalog.editTitle')"
      [subtitle]="f.editando()?.code ?? ''"
      [footer]="true"
      (closed)="f.cancelar()"
    >
      @if (f.editando(); as permiso) {
        <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          <dt class="text-xs text-muted-foreground">{{ f.i18n.t('admin.permissions.catalog.codeLabel') }}</dt>
          <dd>
            <code class="font-mono text-xs [overflow-wrap:anywhere]">{{ permiso.code }}</code>
          </dd>
          <dt class="text-xs text-muted-foreground">{{ f.i18n.t('admin.permissions.catalog.actionLabel') }}</dt>
          <dd>{{ f.labels.action(permiso) }}</dd>
        </dl>
        <label class="flex flex-col gap-1.5 text-sm font-medium">
          {{ f.i18n.t('admin.permissions.catalog.nameLabel') }}
          <textarea
            hlmTextarea
            rows="3"
            class="w-full"
            [ngModel]="f.borradores()[permiso.code] ?? permiso.description"
            (ngModelChange)="f.escribir(permiso.code, $event)"
          ></textarea>
        </label>
        <p class="text-xs text-muted-foreground">{{ f.i18n.t('admin.permissions.catalog.resetHint') }}</p>
      }
      <div sheetFooter class="flex w-full flex-wrap gap-2 sm:w-auto">
        @if (f.editando(); as permiso) {
          <button hlmBtn variant="outline" type="button" class="min-h-11 max-[599.98px]:flex-1" (click)="f.cancelar()">
            {{ f.i18n.t('admin.common.cancel') }}
          </button>
          <button
            hlmBtn
            variant="outline"
            type="button"
            class="min-h-11 max-[599.98px]:flex-1"
            [disabled]="f.guardando() === permiso.code"
            (click)="f.restablecerYCerrar(permiso)"
          >
            <fin-icon name="undo" aria-hidden="true" /> {{ f.i18n.t('admin.permissions.catalog.resetText') }}
          </button>
          <button
            hlmBtn
            type="button"
            class="min-h-11 max-[599.98px]:flex-1"
            [disabled]="!f.cambiado(permiso) || f.guardando() === permiso.code"
            (click)="f.guardarYCerrar(permiso)"
          >
            <fin-icon name="check" aria-hidden="true" /> {{ f.i18n.t('form.actions.save') }}
          </button>
        }
      </div>
    </fin-sheet-panel>
  `,
})
export class PermissionCatalogComponent {
  readonly f = inject(PermissionCatalogFachada);
}
