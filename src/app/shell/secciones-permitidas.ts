import { computed, inject } from '@angular/core';
import { CAPABILITIES, FEATURES, navigation } from '@core/state/store';

export function seccionesPermitidas() {
  const caps = inject(CAPABILITIES);
  const features = inject(FEATURES);
  return computed(() => navigation.filter((n) => caps.allows(n.capability) && features.enabled(n.path)));
}
