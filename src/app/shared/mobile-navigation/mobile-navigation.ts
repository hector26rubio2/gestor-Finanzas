import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';

@Component({
  selector: 'fin-mobile-navigation',
  imports: [RouterLink, RouterLinkActive, IconComponent],
  templateUrl: './mobile-navigation.html',
  styleUrl: './mobile-navigation.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MobileNavigationComponent {
  readonly i18n = inject(I18nService);
  readonly items = input.required<readonly { path: string; icon: string }[]>();
  readonly expanded = input(false);
  readonly openMenu = output<void>();
  readonly shortcuts = computed(() =>
    ['dashboard', 'movements', 'accounts', 'calendar']
      .map((path) => this.items().find((item) => item.path === path))
      .filter((item) => item !== undefined),
  );
}
