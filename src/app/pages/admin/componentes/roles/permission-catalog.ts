import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { Pantalla } from '@ui/pantalla';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { PermissionCatalogFachada } from './permission-catalog.fachada';

@Component({
  selector: 'app-admin-permission-catalog',
  imports: [
    FormsModule,
    HlmButton,
    HlmInput,
    HlmTextarea,
    IconComponent,
    PagerComponent,
    SheetPanelComponent,
    AdminPanelComponent,
  ],
  providers: [PermissionCatalogFachada],
  host: {
    class: 'min-w-0 min-[1280px]:flex min-[1280px]:min-h-0',
    '[class]': "expandido() ? 'min-[1280px]:flex-1' : 'shrink-0'",
  },
  template: `
    <app-admin-panel
      class="min-w-0 min-[1280px]:min-h-0 min-[1280px]:w-full"
      [fullWidthActions]="expandido()"
      [denseHeader]="true"
      [title]="f.i18n.t('admin.permissions.catalog.title')"
      [subtitle]="f.i18n.t('admin.permissions.catalog.subtitle')"
    >
      <div panelActions class="flex min-w-0 items-center gap-2" [class]="expandido() ? 'w-full' : 'flex-wrap'">
        @if (expandido()) {
          <input
            hlmInput
            type="search"
            class="h-9 min-w-0 flex-1"
            [placeholder]="f.i18n.t('admin.permissions.catalog.search')"
            [attr.aria-label]="f.i18n.t('admin.permissions.catalog.search')"
            [ngModel]="f.filtro()"
            (ngModelChange)="f.filtro.set($event); paginaSolicitada.set(1)"
          />
        } @else {
          <span class="text-sm text-muted-foreground tabular-nums" aria-live="polite">{{
            f.i18n.t('admin.permissions.catalog.count', { count: f.abierto() ? f.visibles().length : f.total() })
          }}</span>
        }
        <button
          hlmBtn
          variant="outline"
          type="button"
          data-slot="abrir-catalogo"
          class="h-9 shrink-0 max-[599.98px]:min-h-11"
          [attr.aria-expanded]="f.abierto()"
          (click)="f.abierto.set(!f.abierto())"
        >
          <fin-icon [name]="f.abierto() ? 'close' : 'edit'" aria-hidden="true" />
          {{ f.i18n.t(f.abierto() ? 'admin.permissions.catalog.close' : 'admin.permissions.catalog.open') }}
        </button>
      </div>
      @if (f.abierto()) {
        <div class="flex min-h-0 min-w-0 flex-1 flex-col p-3">
          <div
            class="flex min-h-0 min-w-0 flex-1 flex-col gap-3 pe-1"
            [class]="
              tableta() ? null : 'max-h-[min(48vh,26rem)] overflow-y-auto overscroll-contain min-[1280px]:max-h-none'
            "
            data-slot="catalogo-permisos-scroll"
            tabindex="0"
            role="region"
            [attr.aria-label]="f.i18n.t('admin.permissions.catalog.title')"
          >
            @for (grupo of gruposMostrados(); track grupo.recurso) {
              <section
                data-slot="catalogo-seccion"
                class="flex min-w-0 shrink-0 flex-col gap-1 rounded-lg border border-border/75 p-2.5"
              >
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
              <p role="status" class="py-6 text-center text-sm text-muted-foreground">
                {{ f.i18n.t('admin.permissions.picker.empty') }}
              </p>
            }
          </div>
          @if (tableta() && f.visibles().length > tamanoPagina) {
            <fin-pager
              class="mt-3 border-t border-border pt-3"
              [page]="pagina()"
              [size]="tamanoPagina"
              [total]="f.visibles().length"
              (pageChange)="paginaSolicitada.set($event)"
            />
          }
        </div>
      }
    </app-admin-panel>
    <fin-sheet-panel
      [wide]="true"
      [open]="!!f.editando()"
      [title]="f.i18n.t('admin.permissions.catalog.editTitle')"
      [subtitle]="f.i18n.t('admin.permissions.catalog.subtitle')"
      [footer]="true"
      (closed)="f.cancelar()"
    >
      @if (f.editando(); as permiso) {
        <div
          data-slot="editor-texto-capacidad"
          class="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]"
        >
          <dl class="grid min-w-0 content-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <dt class="text-xs text-muted-foreground">{{ f.i18n.t('admin.permissions.catalog.codeLabel') }}</dt>
            <dd>
              <code class="font-mono text-xs [overflow-wrap:anywhere]">{{ permiso.code }}</code>
            </dd>
            <dt class="text-xs text-muted-foreground">{{ f.i18n.t('admin.permissions.catalog.actionLabel') }}</dt>
            <dd>{{ f.labels.action(permiso) }}</dd>
            <dt class="text-xs text-muted-foreground">{{ f.i18n.t('admin.permissions.catalog.nameLabel') }}</dt>
            <dd data-slot="texto-capacidad-actual" class="whitespace-pre-wrap [overflow-wrap:anywhere]">
              {{ permiso.description }}
            </dd>
          </dl>
          <div class="flex min-w-0 flex-col gap-3">
            <label class="flex flex-col gap-1.5 text-sm font-medium">
              {{ f.i18n.t('admin.permissions.catalog.nameLabel') }}
              <textarea
                hlmTextarea
                rows="4"
                class="w-full"
                [ngModel]="f.borradores()[permiso.code] ?? permiso.description"
                (ngModelChange)="f.escribir(permiso.code, $event)"
              ></textarea>
            </label>
            <p class="text-xs text-muted-foreground">{{ f.i18n.t('admin.permissions.catalog.resetHint') }}</p>
          </div>
        </div>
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
  readonly expandido = this.f.abierto.asReadonly();
  protected readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  private readonly pantalla = inject(Pantalla);
  protected readonly tamanoPagina = 10;
  protected readonly paginaSolicitada = signal(1);
  protected readonly pagina = computed(() =>
    Math.min(this.paginaSolicitada(), Math.max(1, Math.ceil(this.f.visibles().length / this.tamanoPagina))),
  );
  protected readonly gruposMostrados = computed(() => {
    const grupos = this.f.grupos();
    if (!this.tableta()) return grupos;
    const inicio = (this.pagina() - 1) * this.tamanoPagina;
    const fin = inicio + this.tamanoPagina;
    let posicion = 0;
    return grupos.flatMap((grupo) => {
      const desde = Math.max(0, inicio - posicion);
      const hasta = fin - posicion;
      posicion += grupo.permisos.length;
      return hasta > desde && desde < grupo.permisos.length
        ? [{ ...grupo, permisos: grupo.permisos.slice(desde, hasta) }]
        : [];
    });
  });
}
