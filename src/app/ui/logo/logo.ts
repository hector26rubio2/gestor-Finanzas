import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'fin-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0 text-primary', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 40 32" class="h-[1.4em] w-auto" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M13 3h25l-3 7H21l-2 5h12l-3 7H16l-3 9H4L13 3Z" fill="currentColor" />
    </svg>
  `,
})
export class LogoComponent {}
