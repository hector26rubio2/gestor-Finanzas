import { Component, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../../admin.fachada';

@Component({
  selector: 'app-admin-save-bar',
  imports: [HlmButton, IconComponent],
  host: { class: 'sticky bottom-4 z-30 block max-[599.98px]:bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' },
  template: `
    @if (fachada.dirty() || fachada.failures().length) {
      <section
        class="rounded-xl border border-border bg-card shadow-pop"
        role="region"
        [attr.aria-label]="i18n.t('admin.save.region')"
      >
        @if (fachada.failures().length) {
          <div class="border-b border-border p-3 text-sm text-destructive" role="alert">
            <p class="font-medium">{{ i18n.t('admin.save.failedTitle') }}</p>
            <ul class="mt-1 list-disc ps-5">
              @for (failure of fachada.failures(); track failure.key) {
                <li>
                  {{ failure.label }}
                  @if (failure.reason) {
                    — {{ failure.reason }}
                  }
                </li>
              }
            </ul>
          </div>
        }
        @if (open() && fachada.dirty()) {
          <ul class="max-h-56 space-y-1 overflow-y-auto border-b border-border p-3 text-sm">
            @for (change of fachada.changes(); track $index) {
              <li class="flex items-start gap-2">
                <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"></span>
                <span>{{ fachada.describe(change) }}</span>
              </li>
            }
          </ul>
        }
        <div
          class="flex flex-wrap items-center justify-between gap-3 p-3 max-[599.98px]:flex-col max-[599.98px]:items-stretch"
        >
          <button
            hlmBtn
            variant="ghost"
            size="sm"
            class="max-[599.98px]:min-h-11"
            [attr.aria-expanded]="open()"
            (click)="open.set(!open())"
          >
            <span aria-live="polite">{{ pendingLabel() }}</span>
            <fin-icon [name]="open() ? 'chevronDown' : 'chevronUp'" />
          </button>
          <div class="flex gap-2 max-[599.98px]:[&>button]:min-h-11 max-[599.98px]:[&>button]:flex-1">
            <button hlmBtn variant="outline" [disabled]="fachada.saving()" (click)="fachada.descartar()">
              <fin-icon name="close" /> {{ i18n.t('admin.save.discard') }}
            </button>
            <button hlmBtn [disabled]="fachada.saving() || !fachada.dirty()" (click)="comandos.guardarBorrador()">
              {{ saveLabel() }}
            </button>
          </div>
        </div>
      </section>
    }
  `,
})
export class AdminSaveBarComponent {
  readonly fachada = inject(AdminFachada);
  readonly comandos = this.fachada.comandos;
  readonly i18n = inject(I18nService);
  readonly open = signal(false);

  pendingLabel(): string {
    const count = this.fachada.count();
    if (!count) return this.i18n.t('admin.save.nothingPending');
    return this.i18n.t(count === 1 ? 'admin.save.pendingOne' : 'admin.save.pendingMany', { count });
  }

  saveLabel(): string {
    if (this.fachada.saving()) return this.i18n.t('admin.save.saving');
    return `${this.i18n.t('admin.save.action')} (${this.fachada.count()})`;
  }
}
