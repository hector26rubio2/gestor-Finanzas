import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { beforeEach, describe, expect, it } from 'vitest';
import { AdminLabels } from './admin-labels';

describe('etiquetas de recursos administrativos', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: {} }] });
  });
  it('traduce el slug graficas sin modificar el codigo del permiso', () => {
    const labels = TestBed.inject(AdminLabels);
    expect(labels.resource('graficas')).toBe(TestBed.inject(I18nService).t('dashboard.view.charts'));
    expect(labels.resource('graficas')).not.toBe('graficas');
  });
});
