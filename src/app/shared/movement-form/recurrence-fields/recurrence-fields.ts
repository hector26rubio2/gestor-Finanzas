import { NgTemplateOutlet } from '@angular/common';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { Component, ElementRef, Input, computed, inject, signal } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { FieldComponent } from '@ui/field/field';

@Component({
  selector: 'fin-movement-recurrence-fields',
  imports: [
    FormsModule,
    UiSelectComponent,
    FieldComponent,
    HlmButton,
    HlmPopoverImports,
    IconComponent,
    NgTemplateOutlet,
  ],
  templateUrl: './recurrence-fields.html',
  host: { style: 'display: contents' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
})
export class MovementRecurrenceFieldsComponent {
  @Input({ required: true }) model!: Record<string, any>;
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly flotante = computed(() => this.pantalla.tamano() !== 'compacto');
  readonly abierto = signal(false);

  valorVisible(): string {
    return (
      this.recurringOptions().find((opcion) => opcion.value === (this.model['recurring'] ?? ''))?.label ??
      this.i18n.t('form.actions.select')
    );
  }

  cerrar(): void {
    this.abierto.set(false);
    setTimeout(() =>
      this.anfitrion.nativeElement
        .querySelector<HTMLElement>('[data-slot="abrir-recurrentes-flotante"]')
        ?.focus({ preventScroll: true }),
    );
  }

  readonly recurringOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('form.actions.select') },
    { value: 'false', label: this.i18n.t('form.movement.recurring.no') },
    { value: 'true', label: this.i18n.t('form.movement.recurring.yes') },
  ]);

  readonly frequencyOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('form.actions.select') },
    { value: 'weekly', label: this.i18n.t('form.frequency.weekly') },
    { value: 'monthly', label: this.i18n.t('form.frequency.monthly') },
    { value: 'yearly', label: this.i18n.t('form.frequency.yearly') },
  ]);
}
