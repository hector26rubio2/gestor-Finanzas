import { Component, inject } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { IconComponent } from '@ui/icon';
import { FlagsFachada } from './flags.fachada';

@Component({
  selector: 'app-admin-alcance-de-bandera',
  imports: [HlmBadge, IconComponent],
  template: `
    <section
      data-slot="alcance-de-bandera"
      class="grid min-w-0 gap-2 rounded-xl border border-border bg-card p-3"
      [attr.aria-label]="f.i18n.t('admin.flags.ultra.title')"
    >
      <header class="flex items-start gap-3">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"
          ><fin-icon name="flag"
        /></span>
        <div class="min-w-0">
          <h3 class="text-sm font-semibold">{{ f.i18n.t('admin.flags.ultra.title') }}</h3>
          @if (f.banderaSeleccionada(); as key) {
            <p class="text-sm [overflow-wrap:anywhere]">{{ f.labels.feature(key) }}</p>
            @if (f.labels.feature(key) !== key) {
              <code class="text-xs [overflow-wrap:anywhere] text-muted-foreground">{{ key }}</code>
            }
          } @else {
            <p class="text-xs text-muted-foreground">{{ f.i18n.t('admin.flags.ultra.empty') }}</p>
          }
        </div>
      </header>
      <dl class="grid min-w-0 gap-2">
        @if (!f.ambitoOrganizacion()) {
          <div class="grid gap-1 rounded-lg border border-border px-2.5 py-2">
            <dt class="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold">
              {{ f.i18n.t('admin.flags.audience.global') }}
              @if (f.banderaSeleccionada(); as key) {
                <span hlmBadge [variant]="f.globalFlagValue(key) ? 'secondary' : 'outline'">
                  {{ f.i18n.t(f.globalFlagValue(key) ? 'admin.flags.ultra.enabled' : 'admin.flags.ultra.disabled') }}
                </span>
              }
            </dt>
            @if (f.ultimaActualizacionGlobal(); as fecha) {
              <dd class="text-xs text-muted-foreground">{{ f.i18n.t('admin.flags.column.updated') }}: {{ fecha }}</dd>
            } @else if (!f.banderaSeleccionada()) {
              <dd class="text-xs text-muted-foreground">{{ f.i18n.t('admin.flags.ultra.globalHint') }}</dd>
            }
          </div>
        }
        <div class="grid gap-1 rounded-lg border border-border px-2.5 py-2">
          <dt class="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold">
            {{ f.i18n.t('admin.flags.audience.organization') }}
            @if (f.banderaSeleccionada(); as key) {
              @if (f.organizacionCargada()) {
                <span hlmBadge [variant]="f.flagValue(key, f.organizationId(), null) ? 'secondary' : 'outline'">
                  {{
                    f.i18n.t(
                      f.flagValue(key, f.organizationId(), null)
                        ? 'admin.flags.ultra.enabled'
                        : 'admin.flags.ultra.disabled'
                    )
                  }}
                </span>
              }
            }
          </dt>
          @if (f.organizationName()) {
            <dd class="text-xs font-medium [overflow-wrap:anywhere]">{{ f.organizationName() }}</dd>
          }
          @if (f.ultimaActualizacionDeOrganizacion(); as fecha) {
            <dd class="text-xs text-muted-foreground">{{ f.i18n.t('admin.flags.column.updated') }}: {{ fecha }}</dd>
          }
          @if (f.banderaSeleccionada(); as key) {
            @if (!f.globalFlagValue(key)) {
              <dd class="text-xs text-muted-foreground">{{ f.i18n.t('admin.flags.blockedByGlobal') }}</dd>
            } @else if (f.sourceLabel(key)) {
              <dd class="text-xs text-muted-foreground">{{ f.sourceLabel(key) }}</dd>
            } @else {
              <dd class="text-xs text-muted-foreground">{{ f.i18n.t('admin.flags.ultra.organizationHint') }}</dd>
            }
          } @else {
            <dd class="text-xs text-muted-foreground">{{ f.i18n.t('admin.flags.ultra.organizationHint') }}</dd>
          }
        </div>
        @if (!f.ambitoOrganizacion()) {
          <div class="grid gap-1 rounded-lg border border-border px-2.5 py-2">
            <dt class="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold">
              {{ f.i18n.t('admin.flags.audience.user') }}
              @if (f.banderaSeleccionada() && f.organizationId()) {
                <span hlmBadge variant="outline" class="tabular-nums">{{ f.estadoPersonalizado() }}</span>
              }
            </dt>
            @if (f.estadoPersonalizado() > 0) {
              <dd class="flex flex-wrap items-center gap-1.5 text-xs">
                <span hlmBadge variant="secondary"
                  >{{ f.i18n.t('admin.flags.ultra.rulesOn') }}: {{ f.reglasDeUsuario().activadas }}</span
                >
                <span hlmBadge variant="outline"
                  >{{ f.i18n.t('admin.flags.ultra.rulesOff') }}: {{ f.reglasDeUsuario().desactivadas }}</span
                >
              </dd>
            }
            <dd class="text-xs text-muted-foreground">{{ f.i18n.t('admin.flags.ultra.userHint') }}</dd>
          </div>
        }
      </dl>
      <p class="border-t border-border pt-2 text-xs text-muted-foreground [@media(max-height:820px)]:sr-only">
        {{ f.i18n.t('admin.flags.ultra.draftHint') }}
      </p>
    </section>
  `,
})
export class AlcanceDeBanderaComponent {
  readonly f = inject(FlagsFachada);
}
