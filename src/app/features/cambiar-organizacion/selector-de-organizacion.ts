import { Component, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { CambioDeOrganizacion } from '@core/session/cambio-de-organizacion.service';
import { AppStore } from '@core/state/store';
import { IconComponent } from '@ui/icon/icon';
import { HlmButton } from '@spartan-ng/helm/button';
import {
  HlmDropdownMenu,
  HlmDropdownMenuGroup,
  HlmDropdownMenuLabel,
  HlmDropdownMenuRadio,
  HlmDropdownMenuRadioIndicator,
  HlmDropdownMenuTrigger,
} from '@spartan-ng/helm/dropdown-menu';

@Component({
  selector: 'app-selector-de-organizacion',
  imports: [
    IconComponent,
    HlmButton,
    HlmDropdownMenu,
    HlmDropdownMenuGroup,
    HlmDropdownMenuLabel,
    HlmDropdownMenuRadio,
    HlmDropdownMenuRadioIndicator,
    HlmDropdownMenuTrigger,
  ],
  templateUrl: './selector-de-organizacion.html',
})
export class SelectorDeOrganizacionComponent {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly cambio = inject(CambioDeOrganizacion);
  readonly espacioActivo = computed(() => this.store.organization()?.name ?? this.i18n.t('shell.personal'));
}
