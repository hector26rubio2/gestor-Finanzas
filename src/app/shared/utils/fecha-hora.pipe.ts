import { Pipe, type PipeTransform } from '@angular/core';
import { formatDateTimeLong } from '@core/utils/dates';

@Pipe({ name: 'fechaHora' })
export class FechaHoraPipe implements PipeTransform {
  transform(instanteUtc: string | null | undefined, idioma: string): string {
    return formatDateTimeLong(instanteUtc, idioma);
  }
}
