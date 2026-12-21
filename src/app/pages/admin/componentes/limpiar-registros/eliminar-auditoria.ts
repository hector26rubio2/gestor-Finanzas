import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Component, computed, inject, output, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { AdminStore } from '@pages/admin/admin.store';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { LimpiezaRegistrosApi } from './limpieza-registros.api';
import { RangoDeAuditoria, rangoDeAuditoria } from './rango-de-auditoria';

@Component({
  selector: 'app-admin-eliminar-auditoria',
  imports: [HlmButton, HlmInput, IconComponent, SheetPanelComponent],
  template: `
    @if (permitido() && organizacion()) {
      <button hlmBtn size="sm" variant="outline" type="button" (click)="abrir()">
        <fin-icon name="trash" /> {{ i18n.t('admin.cleanup.audit.action') }}
      </button>
    }
    @if (abierto(); as destino) {
      <fin-sheet-panel [open]="true" [title]="i18n.t('admin.cleanup.audit.action')" [footer]="true" (closed)="cerrar()">
        <div class="grid gap-4">
          <div class="grid gap-1 rounded-md border border-border p-3">
            <strong>{{ destino.name }}</strong>
            <p class="text-sm text-muted-foreground">{{ i18n.t('admin.cleanup.audit.scope', { zone: zona }) }}</p>
          </div>
          <div class="grid gap-3 min-[520px]:grid-cols-2">
            <label class="grid gap-1 text-sm">
              {{ i18n.t('admin.cleanup.audit.from') }}
              <input
                hlmInput
                type="datetime-local"
                class="min-h-11 min-w-0"
                [value]="desde()"
                [disabled]="ocupado()"
                (input)="cambiarFecha('desde', $event)"
              />
            </label>
            <label class="grid gap-1 text-sm">
              {{ i18n.t('admin.cleanup.audit.to') }}
              <input
                hlmInput
                type="datetime-local"
                class="min-h-11 min-w-0"
                [value]="hasta()"
                [disabled]="ocupado()"
                (input)="cambiarFecha('hasta', $event)"
              />
            </label>
          </div>
          <p class="text-xs text-muted-foreground">{{ i18n.t('admin.cleanup.audit.range') }}</p>
          @if (preview(); as vista) {
            <p role="status" class="rounded-md border border-border bg-muted/30 p-3">
              {{ i18n.t('admin.cleanup.audit.count', { count: vista.count }) }}
            </p>
          }
          @if (mensaje(); as aviso) {
            <p role="alert" class="text-sm text-destructive">{{ aviso }}</p>
          }
        </div>
        <div sheetFooter class="flex flex-wrap gap-2">
          <button hlmBtn type="button" variant="outline" [disabled]="ocupado()" (click)="cerrar()">
            {{ i18n.t('admin.common.cancel') }}
          </button>
          <button hlmBtn type="button" variant="outline" [disabled]="ocupado() || !rango()" (click)="consultar()">
            {{ i18n.t('admin.cleanup.audit.preview') }}
          </button>
          @if ((preview()?.count ?? 0) > 0) {
            <button
              hlmBtn
              type="button"
              variant="destructive"
              [disabled]="ocupado() || !permitido()"
              (click)="borrar()"
            >
              {{ i18n.t('admin.cleanup.audit.confirm') }}
            </button>
          }
        </div>
      </fin-sheet-panel>
    }
  `,
})
export class EliminarAuditoriaComponent {
  private readonly api = inject(LimpiezaRegistrosApi);
  private readonly store = inject(AdminStore);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly app = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly eliminado = output<void>();
  readonly permitido = computed(() => this.caps.allows(P.administracion.auditoria.eliminar));
  readonly organizacion = this.store.organizacionActual;
  readonly abierto = signal<{ id: string; name: string } | null>(null);
  readonly desde = signal('');
  readonly hasta = signal('');
  readonly ocupado = signal(false);
  readonly mensaje = signal('');
  readonly preview = signal<{ rango: RangoDeAuditoria; count: number } | null>(null);
  readonly zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
  readonly rango = computed(() => rangoDeAuditoria(this.abierto()?.id ?? '', this.desde(), this.hasta()));

  abrir(): void {
    const org = this.organizacion();
    if (!org || !this.permitido()) return;
    this.desde.set('');
    this.hasta.set('');
    this.mensaje.set('');
    this.preview.set(null);
    this.abierto.set({ id: org.id, name: org.name });
  }

  cerrar(): void {
    this.abierto.set(null);
    this.preview.set(null);
  }

  cambiarFecha(campo: 'desde' | 'hasta', evento: Event): void {
    this[campo].set((evento.target as HTMLInputElement).value);
    this.preview.set(null);
    this.mensaje.set('');
  }

  async consultar(): Promise<void> {
    const rango = this.rango();
    if (!rango || !this.permitido() || this.ocupado()) return;
    this.preview.set(null);
    this.mensaje.set('');
    this.ocupado.set(true);
    try {
      const { count } = await this.api.previsualizar(rango);
      if (this.rango() === rango) this.preview.set({ rango, count });
    } catch {
      if (this.rango() === rango) this.mensaje.set(this.i18n.t('admin.cleanup.audit.previewFailed'));
    } finally {
      this.ocupado.set(false);
    }
  }

  async borrar(): Promise<void> {
    const vista = this.preview();
    if (!vista || vista.count <= 0 || this.rango() !== vista.rango || !this.permitido() || this.ocupado()) return;
    this.preview.set(null);
    this.ocupado.set(true);
    try {
      const { deleted } = await this.api.eliminarAuditoria(vista.rango, vista.count);
      this.app.toast.set(this.i18n.t('admin.cleanup.audit.done', { count: deleted }));
      this.cerrar();
      this.eliminado.emit();
    } catch {
      this.mensaje.set(this.i18n.t('admin.cleanup.audit.deleteFailed'));
    } finally {
      this.ocupado.set(false);
    }
  }
}
