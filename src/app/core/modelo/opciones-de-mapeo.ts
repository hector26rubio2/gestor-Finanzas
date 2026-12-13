import type { Movement } from './view-model';

export interface OpcionesDeMapeo {
  readonly descripcion?: string;
  readonly categoria?: string;
  readonly persona?: string;
  readonly propiedad?: 'own' | 'loaned';
  readonly recurrente?: boolean;
  readonly producto?: NonNullable<Movement['loanProduct']>;
  readonly plazoMeses?: number;
  readonly aprAnual?: number;
}
