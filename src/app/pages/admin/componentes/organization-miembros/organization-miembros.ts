import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { IconComponent } from '@ui/icon';
import { ApiAdminOrganization } from '@core/api';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { UiSelectComponent } from '@ui/select';
import { PagerComponent } from '@ui/pager';
import { SearchFieldComponent } from '@ui/search-field';
import { OrganizationFilaMiembroComponent } from '@pages/admin/componentes/organization-fila-miembro/organization-fila-miembro';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';

@Component({
  selector: 'app-organization-miembros',
  imports: [
    FormsModule,
    HlmBadge,
    HlmButton,
    HlmInput,
    HlmLabel,
    HlmPopoverImports,
    UiSelectComponent,
    IconComponent,
    NgTemplateOutlet,
    OrganizationFilaMiembroComponent,
    PagerComponent,
    SearchFieldComponent,
  ],
  host: {
    'data-slot': 'miembros',
    class: 'flex min-w-0 flex-col gap-3',
    '[class]':
      "tableta() ? 'min-h-0 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]' : inline() ? 'min-h-0 py-3' : 'py-5'",
  },
  templateUrl: './organization-miembros.html',
})
export class OrganizationMiembrosComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly org = input.required<ApiAdminOrganization>();
  readonly inline = input(false);
  readonly tableta = input(false);
  protected readonly vistaCompleta = computed(() => this.inline() || this.tableta());
  protected readonly estadoMiembro = linkedSignal<string, string>({
    source: computed(() => this.org().id),
    computation: () => '',
  });
  protected readonly rolMiembro = linkedSignal<string, string>({
    source: computed(() => this.org().id),
    computation: () => '',
  });
  protected readonly filtrosActivos = computed(() => Number(!!this.estadoMiembro()) + Number(!!this.rolMiembro()));
  protected readonly opcionesDeEstado = computed(() => [
    { value: '', label: this.f.i18n.t('admin.users.status.all') },
    { value: 'activo', label: this.f.i18n.t('admin.users.state.active') },
    { value: 'inactivo', label: this.f.i18n.t('admin.users.state.inactive') },
  ]);
  protected readonly opcionesDeRol = computed(() => [
    { value: '', label: this.f.i18n.t('admin.users.role.all') },
    ...[...new Set(this.f.members().flatMap(({ roles }) => roles))]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: name })),
  ]);
  private readonly miembrosTabletaFiltrados = computed(() => {
    const estado = this.estadoMiembro();
    const rol = this.rolMiembro();
    return this.f
      .filteredMembers()
      .filter(
        (miembro) =>
          (!estado || (estado === 'activo') === this.f.isActiveStatus(miembro.status)) &&
          (!rol || miembro.roles.includes(rol)),
      );
  });
  protected readonly totalFiltrado = computed(() =>
    this.tableta() ? this.miembrosTabletaFiltrados().length : this.f.filteredMembers().length,
  );
  protected readonly filasVisibles = computed(() => {
    if (!this.tableta()) return this.inline() ? this.f.pagedMembers() : this.f.previewMembers();
    const primero = (this.f.memberPage() - 1) * this.f.pageSize;
    return this.miembrosTabletaFiltrados().slice(primero, primero + this.f.pageSize);
  });
  private readonly listaMiembros = viewChild<ElementRef<HTMLUListElement>>('listaMiembros');
  private readonly injector = inject(Injector);
  private readonly entradaDeAlta = viewChild<ElementRef<HTMLInputElement>>('entradaDeAlta');
  protected readonly mostrandoAlta = linkedSignal<string, boolean>({
    source: computed(() => this.org().id),
    computation: () => false,
  });

  alternarAlta(): void {
    this.mostrandoAlta.update((abierta) => !abierta);
    if (!this.mostrandoAlta()) {
      this.f.onQuery('');
      return;
    }
    afterNextRender(() => this.entradaDeAlta()?.nativeElement.focus(), { injector: this.injector });
  }

  buscarMiembros(texto: string): void {
    this.f.memberSearch.set(texto);
    if (this.vistaCompleta()) this.cambiarPagina(1);
  }

  seleccionarFiltro(tipo: 'estado' | 'rol', valor: string): void {
    (tipo === 'estado' ? this.estadoMiembro : this.rolMiembro).set(valor);
    this.cambiarPagina(1);
  }

  limpiarFiltros(): void {
    this.estadoMiembro.set('');
    this.rolMiembro.set('');
    this.cambiarPagina(1);
  }

  cambiarPagina(pagina: number): void {
    this.f.memberPage.set(pagina);
    const lista = this.listaMiembros()?.nativeElement;
    if (this.tableta() && lista) lista.scrollTop = 0;
  }
}
