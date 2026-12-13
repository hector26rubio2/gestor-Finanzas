import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { ApiPermissionDescriptor } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

@Component({
  selector: 'app-admin-permission-catalog',
  imports: [FormsModule, HlmButton, HlmInput, HlmTextarea, IconComponent, SheetPanelComponent, AdminPanelComponent],
  template: `
    <app-admin-panel
      [title]="i18n.t('admin.permissions.catalog.title')"
      [subtitle]="i18n.t('admin.permissions.catalog.subtitle')"
    >
      <div panelActions class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <span class="text-sm text-muted-foreground tabular-nums" aria-live="polite">{{
          i18n.t('admin.permissions.catalog.count', { count: permisos.catalog().length })
        }}</span>
        <button
          hlmBtn
          variant="outline"
          type="button"
          data-slot="abrir-catalogo"
          class="min-h-11 max-[599.98px]:flex-1"
          [attr.aria-expanded]="abierto()"
          (click)="abierto.set(!abierto())"
        >
          <fin-icon [name]="abierto() ? 'close' : 'edit'" aria-hidden="true" />
          {{ i18n.t(abierto() ? 'admin.permissions.catalog.close' : 'admin.permissions.catalog.open') }}
        </button>
      </div>
      @if (abierto()) {
        <div class="flex min-w-0 flex-col gap-4 px-4 py-4 sm:px-5">
          <input
            hlmInput
            type="search"
            class="min-h-11 w-full"
            [placeholder]="i18n.t('admin.permissions.catalog.search')"
            [attr.aria-label]="i18n.t('admin.permissions.catalog.search')"
            [ngModel]="filtro()"
            (ngModelChange)="filtro.set($event)"
          />
          <div class="flex min-w-0 flex-col gap-6">
            @for (grupo of grupos(); track grupo.recurso) {
              <section data-slot="catalogo-seccion" class="flex min-w-0 flex-col gap-1">
                <h3 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {{ labels.resource(grupo.recurso) }}
                  <span class="font-normal tabular-nums">· {{ grupo.permisos.length }}</span>
                </h3>
                <ul class="divide-y divide-border">
                  @for (permiso of grupo.permisos; track permiso.code) {
                    <li class="min-w-0">
                      <button
                        type="button"
                        data-slot="catalogo-fila"
                        class="flex min-h-11 w-full min-w-0 items-start gap-3 rounded-md py-2 text-left hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default disabled:hover:bg-transparent"
                        [disabled]="!puedeEditar"
                        (click)="editar(permiso)"
                      >
                        <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span class="text-sm [overflow-wrap:anywhere]">{{ permiso.description }}</span>
                          <code class="font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">{{
                            permiso.code
                          }}</code>
                        </span>
                        <span class="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{{
                          labels.action(permiso)
                        }}</span>
                      </button>
                    </li>
                  }
                </ul>
              </section>
            } @empty {
              <p class="py-6 text-center text-sm text-muted-foreground">
                {{ i18n.t('admin.permissions.picker.empty') }}
              </p>
            }
          </div>
        </div>
      }
    </app-admin-panel>
    <fin-sheet-panel
      [open]="!!editando()"
      [title]="i18n.t('admin.permissions.catalog.editTitle')"
      [subtitle]="editando()?.code ?? ''"
      [footer]="true"
      (closed)="cancelar()"
    >
      @if (editando(); as permiso) {
        <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.permissions.catalog.codeLabel') }}</dt>
          <dd>
            <code class="font-mono text-xs [overflow-wrap:anywhere]">{{ permiso.code }}</code>
          </dd>
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.permissions.catalog.actionLabel') }}</dt>
          <dd>{{ labels.action(permiso) }}</dd>
        </dl>
        <label class="flex flex-col gap-1.5 text-sm font-medium">
          {{ i18n.t('admin.permissions.catalog.nameLabel') }}
          <textarea
            hlmTextarea
            rows="3"
            class="w-full"
            [ngModel]="borradores()[permiso.code] ?? permiso.description"
            (ngModelChange)="escribir(permiso.code, $event)"
          ></textarea>
        </label>
        <p class="text-xs text-muted-foreground">{{ i18n.t('admin.permissions.catalog.resetHint') }}</p>
      }
      <div sheetFooter class="flex w-full flex-wrap gap-2 sm:w-auto">
        @if (editando(); as permiso) {
          <button hlmBtn variant="outline" type="button" class="min-h-11 max-[599.98px]:flex-1" (click)="cancelar()">
            {{ i18n.t('admin.common.cancel') }}
          </button>
          <button
            hlmBtn
            variant="outline"
            type="button"
            class="min-h-11 max-[599.98px]:flex-1"
            [disabled]="guardando() === permiso.code"
            (click)="restablecerYCerrar(permiso)"
          >
            <fin-icon name="undo" aria-hidden="true" /> {{ i18n.t('admin.permissions.catalog.resetText') }}
          </button>
          <button
            hlmBtn
            type="button"
            class="min-h-11 max-[599.98px]:flex-1"
            [disabled]="!cambiado(permiso) || guardando() === permiso.code"
            (click)="guardarYCerrar(permiso)"
          >
            <fin-icon name="check" aria-hidden="true" /> {{ i18n.t('form.actions.save') }}
          </button>
        }
      </div>
    </fin-sheet-panel>
  `,
})
export class PermissionCatalogComponent {
  readonly store = inject(AdminStore);
  readonly permisos = inject(AdminPermissionsStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly puedeEditar = inject(CAPABILITIES).allows(P.administracion.capacidades.editar);
  readonly abierto = signal(false);
  readonly editando = signal<ApiPermissionDescriptor | null>(null);
  readonly filtro = signal('');
  readonly borradores = signal<Readonly<Partial<Record<string, string>>>>({});
  readonly guardando = signal<string | null>(null);
  readonly visibles = computed(() => {
    const texto = this.filtro().trim().toLowerCase();
    return this.permisos
      .catalog()
      .filter((permiso) => !texto || `${permiso.code} ${permiso.description}`.toLowerCase().includes(texto));
  });

  readonly grupos = computed(() => {
    const porRecurso = new Map<string, ApiPermissionDescriptor[]>();
    for (const permiso of this.visibles()) {
      const lista = porRecurso.get(permiso.resource) ?? [];
      lista.push(permiso);
      porRecurso.set(permiso.resource, lista);
    }
    return [...porRecurso].map(([recurso, permisos]) => ({ recurso, permisos }));
  });

  editar(permiso: ApiPermissionDescriptor): void {
    if (this.puedeEditar) this.editando.set(permiso);
  }

  cancelar(): void {
    const actual = this.editando();
    if (actual) this.borradores.update((actuales) => ({ ...actuales, [actual.code]: undefined }));
    this.editando.set(null);
  }

  async guardarYCerrar(permiso: ApiPermissionDescriptor): Promise<void> {
    if (await this.guardar(permiso)) this.editando.set(null);
  }

  async restablecerYCerrar(permiso: ApiPermissionDescriptor): Promise<void> {
    if (await this.restablecer(permiso)) this.editando.set(null);
  }

  escribir(code: string, valor: string): void {
    this.borradores.update((actuales) => ({ ...actuales, [code]: valor }));
  }

  cambiado(permiso: ApiPermissionDescriptor): boolean {
    const borrador = this.borradores()[permiso.code];
    return borrador !== undefined && borrador.trim() !== permiso.description;
  }

  async guardar(permiso: ApiPermissionDescriptor): Promise<boolean> {
    if (!this.puedeEditar) return false;
    if (!this.cambiado(permiso)) return true;
    return this.enviar(permiso.code, this.borradores()[permiso.code] ?? '');
  }

  async restablecer(permiso: ApiPermissionDescriptor): Promise<boolean> {
    return this.enviar(permiso.code, '');
  }

  private async enviar(code: string, descripcion: string): Promise<boolean> {
    this.guardando.set(code);
    try {
      await this.permisos.guardarDescripcion(code, descripcion);
      this.borradores.update((actuales) => ({ ...actuales, [code]: undefined }));
      return true;
    } catch {
      return false;
    } finally {
      this.guardando.set(null);
    }
  }
}
