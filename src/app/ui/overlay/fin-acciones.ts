import { Directive } from '@angular/core';

@Directive({
  selector: '[finAcciones]',
  host: {
    'data-slot': 'acciones-del-formulario',
    class:
      'sticky bottom-[calc(-1.5rem-env(safe-area-inset-bottom))] z-10 col-span-full -mx-6 mt-1 -mb-[calc(1.5rem+env(safe-area-inset-bottom))] flex items-stretch gap-3 border-t border-border bg-card px-6 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] compacto:-mx-5 compacto:px-5 [&>button]:h-auto [&>button]:min-h-11 [&>button]:rounded-xl [&>button]:font-semibold [&>button:last-child]:flex-1 [&>button:last-child]:whitespace-normal',
  },
})
export class FinAcciones {}
