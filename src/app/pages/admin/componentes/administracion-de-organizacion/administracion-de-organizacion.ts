import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { HlmButton } from '@spartan-ng/helm/button';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { AdministrationApi, ApiPage, ApiPermissionDescriptor } from '@core/api';
import { AppStore } from '@core/state';
import { UiSelectComponent } from '@ui/select';

const prerrogativas = [
  { code: 'administracion.organizacion.gestionar', description: 'Gestionar roles y permisos de esta organización' },
  {
    code: 'administracion.roles.delegar.invitaciones',
    description: 'Invitar miembros con roles concedibles de esta organización',
  },
  {
    code: 'administracion.roles.delegar.banderas',
    description: 'Editar únicamente las funcionalidades delegadas de esta organización',
  },
  {
    code: 'administracion.roles.delegar.auditoria',
    description: 'Consultar la auditoría de esta organización sin eliminar eventos',
  },
];
type Target = { id: string; kind?: 'role' | 'member'; name: string; permissions: readonly string[] };
type PermissionsList = ReadonlyArray<{ code: string; description: string }>;

@Component({
  selector: 'app-administracion-de-organizacion',
  imports: [FormsModule, HlmButton, UiSelectComponent],
  template: `
    <section
      class="grid min-w-0 gap-4 rounded-card border border-border bg-card p-4"
      aria-labelledby="delegacion-titulo"
    >
      <header>
        <h2 id="delegacion-titulo" class="text-lg font-semibold">
          {{ plataforma() ? 'Delegación por organización' : 'Administración de mi organización' }}
        </h2>
        <p class="text-sm text-muted-foreground">
          {{
            plataforma()
              ? 'Elige dónde tendrá efecto la delegación y si se aplica al rol o directamente a una persona.'
              : 'Edita solo los permisos de los roles de ' + (store.organization()?.name ?? 'tu organización') + '.'
          }}
        </p>
      </header>
      @if (plataforma()) {
        <fin-select
          [options]="organizaciones()"
          ariaLabel="Organización de la delegación"
          [ngModel]="organization()"
          (ngModelChange)="organization.set($event)"
          [disabled]="saving()"
        />
      }
      @if (loading()) {
        <p role="status">Cargando permisos…</p>
      } @else {
        @if (targets().length) {
          <div class="grid gap-3 md:grid-cols-[minmax(12rem,1fr)_minmax(0,2fr)]">
            <div class="grid content-start gap-2">
              <fin-select
                [options]="destinos()"
                ariaLabel="Rol o persona"
                [ngModel]="targetKey()"
                (ngModelChange)="elegir($event)"
                [disabled]="saving()"
              />
              @if (!plataforma() && totalPages() > 1) {
                <div class="flex items-center gap-2">
                  <button
                    hlmBtn
                    variant="outline"
                    type="button"
                    [disabled]="saving() || page() <= 1"
                    (click)="page.update((p) => p - 1)"
                  >
                    Anterior
                  </button>
                  <span>{{ page() }} / {{ totalPages() }}</span>
                  <button
                    hlmBtn
                    variant="outline"
                    type="button"
                    [disabled]="saving() || page() >= totalPages()"
                    (click)="page.update((p) => p + 1)"
                  >
                    Siguiente
                  </button>
                </div>
              }
            </div>
            @if (target(); as destino) {
              <fieldset class="grid min-w-0 gap-2" [disabled]="saving()">
                <legend class="mb-2 font-medium">{{ destino.name }}</legend>
                <div
                  class="grid max-h-[48vh] gap-1 overflow-y-auto overscroll-contain p-0.5"
                  tabindex="0"
                  role="region"
                  aria-label="Permisos disponibles"
                >
                  @for (opcion of catalog(); track opcion.code) {
                    <label class="flex min-w-0 items-center gap-2 rounded-md border border-border px-3 py-1.5">
                      <input
                        class="size-4 shrink-0 accent-primary"
                        type="checkbox"
                        [checked]="draft().has(opcion.code)"
                        (change)="alternar(opcion.code)"
                      />
                      <span class="min-w-0 break-words">{{ opcion.description || opcion.code }}</span>
                    </label>
                  }
                </div>
                <button
                  hlmBtn
                  size="sm"
                  type="button"
                  class="justify-self-end"
                  [disabled]="saving() || !dirty()"
                  (click)="guardar()"
                >
                  Guardar permisos
                </button>
              </fieldset>
            }
          </div>
        } @else if (organization() || !plataforma()) {
          <p class="text-sm text-muted-foreground">No hay roles editables ni personas disponibles.</p>
        }
      }
      @if (message(); as aviso) {
        <p role="status" class="text-sm">{{ aviso }}</p>
      }
    </section>
  `,
})
export class AdministracionDeOrganizacionComponent {
  protected readonly store = inject(AppStore);
  private readonly api = inject(AdministrationApi);
  private readonly transport = inject(API_TRANSPORT);

  readonly plataforma = input(false);
  readonly organization = signal('');
  readonly organizaciones = signal<readonly { value: string; label: string }[]>([]);
  readonly targets = signal<readonly Target[]>([]);
  readonly catalog = signal<PermissionsList>([]);
  readonly targetKey = signal('');
  readonly draft = signal<ReadonlySet<string>>(new Set());
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly message = signal('');
  readonly page = signal(1);
  readonly totalPages = signal(1);
  readonly target = computed(() => this.targets().find((t) => this.key(t) === this.targetKey()));
  readonly destinos = computed(() =>
    this.targets().map((t) => ({
      value: this.key(t),
      label: (t.kind === 'member' ? 'Persona: ' : this.plataforma() ? 'Rol: ' : '') + t.name,
    })),
  );
  readonly dirty = computed(() => {
    const before = this.target()?.permissions ?? [];
    return before.length !== this.draft().size || before.some((p) => !this.draft().has(p));
  });
  private revision = 0;

  constructor() {
    effect(() => {
      if (!this.plataforma()) return;
      void this.cargarOrganizaciones();
    });
    effect(() => {
      const plataforma = this.plataforma();
      const id = plataforma ? this.organization() : (this.store.organization()?.id ?? '');
      const pagina = this.page();
      untracked(() => void this.cargar(plataforma, id, pagina));
    });
  }

  elegir(key: string): void {
    this.targetKey.set(key);
    this.draft.set(new Set(this.target()?.permissions ?? []));
    this.message.set('');
  }

  alternar(code: string): void {
    this.draft.update((before) => {
      const next = new Set(before);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  async guardar(): Promise<void> {
    const target = this.target();
    const org = this.organization();
    if (!target || this.saving() || !this.dirty()) return;
    this.saving.set(true);
    this.message.set('');
    const revision = this.revision;
    const permisos = [...this.draft()];
    try {
      const path = this.plataforma()
        ? '/api/v1/superadmin/organizations/' + org + '/delegations/' + target.kind + '/' + target.id
        : '/api/v1/organization/admin/roles/' + target.id + '/permissions';
      await firstValueFrom(this.transport.request<void>({ method: 'PUT', path, body: { permissions: permisos } }));
      if (revision !== this.revision) return;
      this.targets.update((items) =>
        items.map((t) => (this.key(t) === this.key(target) ? { ...t, permissions: permisos } : t)),
      );
      this.message.set('Permisos guardados.');
    } catch {
      if (revision === this.revision)
        this.message.set('No se pudieron guardar los permisos. Los cambios siguen en el formulario.');
    } finally {
      this.saving.set(false);
    }
  }

  private key(t: Target): string {
    return (t.kind ?? 'role') + ':' + t.id;
  }

  private async cargarOrganizaciones(): Promise<void> {
    try {
      const options: { value: string; label: string }[] = [];
      for (let p = 1; ; p++) {
        const lote = await firstValueFrom(this.api.adminOrganizations(p, 100));
        options.push(...lote.items.filter((o) => o.isActive).map((o) => ({ value: o.id, label: o.name })));
        if (!lote.hasNext) break;
      }
      this.organizaciones.set(options);
    } catch {
      this.message.set('No se pudieron cargar las organizaciones.');
    }
  }

  private async cargar(plataforma: boolean, id: string, page: number): Promise<void> {
    const revision = ++this.revision;
    this.targets.set([]);
    this.elegir('');
    if (!id) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    try {
      if (plataforma) {
        const data = await firstValueFrom(
          this.transport.request<readonly Target[]>({
            method: 'GET',
            path: '/api/v1/superadmin/organizations/' + id + '/delegations',
          }),
        );
        if (revision !== this.revision) return;
        this.catalog.set(prerrogativas);
        this.targets.set(data);
      } else {
        const data = await firstValueFrom(
          this.transport.request<{ roles: ApiPage<Target>; catalog: ApiPermissionDescriptor[] }>({
            method: 'GET',
            path: '/api/v1/organization/admin/roles',
            params: { page },
          }),
        );
        if (revision !== this.revision) return;
        this.catalog.set(data.catalog);
        this.targets.set(data.roles.items);
        this.totalPages.set(data.roles.totalPages);
      }
    } catch {
      if (revision === this.revision) this.message.set('No se pudieron cargar los permisos.');
    } finally {
      if (revision === this.revision) this.loading.set(false);
    }
  }
}
