import { Component, inject } from '@angular/core';
import { AdminFachada } from '../../admin.fachada';

@Component({
  selector: 'app-admin-pie-movil',
  host: { class: 'block min-[600px]:hidden', 'data-slot': 'pie-movil' },
  template: `
    @if (!fachada.dirty()) {
      <div class="h-16" aria-hidden="true"></div>
      <div
        class="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex px-4 [&>*]:pointer-events-auto [&>*]:min-h-11 [&>*]:flex-1 [&>*]:shadow-pop"
      >
        <ng-content />
      </div>
    }
  `,
})
export class AdminPieMovilComponent {
  protected readonly fachada = inject(AdminFachada);
}
