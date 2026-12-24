import { Directive } from '@angular/core';
import { classes } from '@spartan-ng/helm/utils';

@Directive({
  selector: '[hlmAlertDialogFooter],hlm-alert-dialog-footer',
  host: { 'data-slot': 'alert-dialog-footer' },
})
export class HlmAlertDialogFooter {
  constructor() {
    classes(() => 'flex gap-3 *:min-h-11 *:rounded-xl *:font-semibold *:last:flex-1 *:last:whitespace-normal');
  }
}
